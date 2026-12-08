import 'dart:async';

import 'package:flutter/foundation.dart';

import '../format.dart' show formatDistance;
import '../compass.dart';
import '../locate.dart';
import '../models/course.dart';
import '../route.dart';
import '../run.dart';
import '../run_nav.dart';
import '../run_device.dart';
import 'safe_notifier.dart';

/// 달리기 단계: 준비 → GPS 잡는 중 → 달리는 중 ⇄ 일시정지 → 끝
/// (예전엔 출발점에서 멀면 출발점 안내에서 멈췄지만, 이제 누른 자리에서 바로 기록하고 코스 어디서든 한 바퀴를 돌면 완주)
enum RunPhase { ready, starting, running, paused, finished }

/// 달리기 기록 상태. 위치 흐름(track)·음성/진동(device)·시계(now)를 밖에서 받아 가짜로 바꿔 시험할 수 있게 했습니다.
/// 계산은 run.dart 의 순수 함수가 하고, 여기서는 위치가 올 때마다 그것들을 이어 붙입니다.
class RunController extends ChangeNotifier with SafeNotifier {
  RunController({required this.course, required this.track, required this.device, this.compass, this.onCompleted, DateTime Function()? now})
    : _now = now ?? DateTime.now;

  final Course course;
  final TrackFn track;
  final RunDevice device;
  final CompassFn? compass; // 휴대폰 나침반 (없으면 GPS 이동 방향만)

  /// 완주로 판정되면 부름 (코스 id) — 화면이 ✓ 완주 저장소에 넣음
  final void Function(int courseId)? onCompleted;
  final DateTime Function() _now;

  RunPhase phase = RunPhase.ready;
  String? error; // 시작하지 못한 이유 (권한 거절 · 위치 꺼짐)
  String? gpsWarning; // 달리는 중 위치가 끊긴 이유 (다시 들어오면 사라짐)
  bool voiceOn = true;
  bool offCourse = false;
  bool completed = false; // 끝낼 때 완주로 판정됐는지
  double? toCourseM; // 코스에 들어서기 전 코스에서 멀면(300m 넘게) 코스까지 거리(m) — "코스까지 ○○" 안내. 아니면 null
  bool joined = false; // 코스에 한 번이라도 들어섰는지 (그 전에는 벗어남 알림을 울리지 않음)
  bool navView = true; // 내비 보기(달리는 방향이 위로, 지도를 눕힘) ↔ 평면 보기
  double? heading; // 화살표·내비 지도 방향(°, 북 0): 서 있거나 걸으면 나침반, 달리면 GPS 이동 방향 (blendHeading)
  int pathIndex = 0; // 코스에서 지금 몇 번째 구간인지 (지나온 길 · 남은 길 나누기)

  double distance = 0; // 달린 거리(m)
  Pt? me; // 지금 내 자리
  final List<List<Pt>> segments = []; // 내가 달린 선 (일시정지마다 끊김)
  final List<Split> _splits = [];
  final OffCourseWatch _watch = OffCourseWatch();
  late final LapProgress _lap = LapProgress(course.path);
  final List<Fix> _recent = []; // 방향·빠르기를 셀 최근 위치들 (튄 값도 섞이지만 headingMinM 로 걸러짐)
  double? _gpsHeading; // GPS 이동 방향. 멈춰 있으면 마지막 방향 그대로
  double? _compassHeading; // 흔들림을 거른 나침반 방향
  StreamSubscription<double>? _compassSub;
  DateTime? _headingTold; // 나침반 때문에 화면을 마지막으로 다시 그린 때 (1초에 30번 다시 그리지 않게)

  StreamSubscription<Fix>? _sub;
  Timer? _ticker;
  Timer? _retry;
  Fix? _last; // 거리에 마지막으로 넣은 위치
  Duration _acc = Duration.zero; // 일시정지 전까지 쌓인 시간
  DateTime? _since; // 이번에 달리기 시작한 때

  Duration get elapsed => _acc + (_since == null ? Duration.zero : _now().difference(_since!));
  double? get avgPace => averagePace(distance, elapsed);
  double? get pace => currentPace(_splits);
  Pt get start => [course.startLng, course.startLat];

  /// 한 바퀴 중 지난 비율 0~1 (어디서 시작해도 지난 코스 길만 셈)
  double get lapRatio => _lap.ratio;

  /// "달리기 시작": 위치를 받기 시작. 첫 위치가 오면 시간이 흐름
  void startRun() {
    if (phase != RunPhase.ready) return;
    phase = RunPhase.starting;
    error = null;
    notifyListeners();
    _listen();
    _compassSub = compass?.call().listen(_onCompass, onError: (Object _) {}); // 나침반이 안 되면 GPS 방향만
  }

  /// 빠르기에 맞춰 나침반 · GPS 방향을 섞음
  void _mixHeading() => heading = blendHeading(_compassHeading, _gpsHeading, speedNow(_recent, _now()));

  void _onCompass(double raw) {
    if (phase == RunPhase.finished) return;
    _compassHeading = smoothHeading(_compassHeading, raw);
    final before = heading;
    _mixHeading();
    // 2° 넘게 바뀌었을 때만, 0.1초에 한 번까지 다시 그림
    final now = _now();
    final h = heading!;
    if (before != null && turnDeg(before, h).abs() < 2) return;
    if (_headingTold != null && now.difference(_headingTold!) < const Duration(milliseconds: 100)) return;
    _headingTold = now;
    notifyListeners();
  }

  void _listen() {
    _sub = track().listen(_onFix, onError: _onError, onDone: _onDone);
  }

  /// 위치 흐름이 끊겼을 때(GPS 꺼짐 등) 달리는 중이면 3초 뒤 다시 받아 봄 — 위치를 다시 켜면 이어서 기록
  void _onDone() {
    if (phase != RunPhase.running && phase != RunPhase.paused) return;
    _retry?.cancel();
    _retry = Timer(const Duration(seconds: 3), () {
      if (phase == RunPhase.running || phase == RunPhase.paused) _listen();
    });
  }

  void pause() {
    if (phase != RunPhase.running) return;
    _acc = elapsed;
    _since = null;
    phase = RunPhase.paused;
    _ticker?.cancel();
    _say('일시정지');
    notifyListeners();
  }

  void resume() {
    if (phase != RunPhase.paused) return;
    _since = _now();
    // 쉬는 동안 걸은 거리는 넣지 않음: 다시 시작한 자리(쉬는 동안 받은 마지막 위치)부터 새 선
    final here = me;
    _last = here == null ? null : (at: here, time: _since!);
    if (here != null) segments.add([here]);
    phase = RunPhase.running;
    _startTicker();
    _say('다시 시작해요');
    notifyListeners();
  }

  /// 끝내기: 기록을 멈추고 완주인지 판정
  void finish() {
    if (phase == RunPhase.starting) {
      _stop();
      phase = RunPhase.ready;
      notifyListeners();
      return;
    }
    if (phase != RunPhase.running && phase != RunPhase.paused) return;
    _acc = elapsed;
    _since = null;
    _stop();
    offCourse = false;
    toCourseM = null;
    completed = isCourseFinished(lapRatio: lapRatio, runM: distance, courseM: course.distanceM);
    // 줄인 코스(왕복)는 원래 코스를 다 달린 게 아니라서 원래 코스의 ✓ 완주는 찍지 않음
    if (completed && course.shortKm == null) onCompleted?.call(course.id);
    phase = RunPhase.finished;
    _say(completed ? '완주했어요! ${formatRunKm(distance)}' : '달리기를 끝냈어요');
    notifyListeners();
  }

  /// 내비 보기 ↔ 평면 보기
  void toggleView() {
    navView = !navView;
    notifyListeners();
  }

  void toggleVoice() {
    voiceOn = !voiceOn;
    notifyListeners();
  }

  void _onFix(Fix fix) {
    if (phase == RunPhase.finished || phase == RunPhase.ready) return;
    gpsWarning = null;
    me = fix.at;
    _recent.add(fix);
    if (_recent.length > headingKeep) _recent.removeAt(0);
    _gpsHeading = nextHeading([for (final f in _recent) f.at], _gpsHeading);
    _mixHeading();
    final toPath = distanceToPathM(fix.at, course.path);
    if (toPath <= offCourseM) joined = true;
    toCourseM = !joined && toPath > farFromCourseM ? toPath : null;
    if (phase == RunPhase.starting) {
      _begin();
      // 코스에서 멀어도 기록은 바로: 코스까지 가는 길도 달린 거리. 한 바퀴는 코스에 들어선 뒤 지난 길로 셈
      if (toCourseM != null) _say('코스까지 ${formatDistance(toCourseM!)} 떨어져 있어요. ${finishHint(course.shortKm)}');
    }
    if (phase == RunPhase.paused) {
      notifyListeners();
      return;
    }
    final last = _last;
    if (last == null) {
      _last = fix;
      segments.add([fix.at]);
      _splits.add((m: distance, t: elapsed));
      _lap.pass(fix.at);
    } else if (classifyStep(last, fix) == 'add') {
      _lap.pass(fix.at);
      final before = distance;
      distance += distanceM(last.at, fix.at);
      _last = fix;
      segments.last.add(fix.at);
      _splits.add((m: distance, t: elapsed));
      for (final km in kmCrossed(before, distance)) {
        _say(kmAnnouncement(km, elapsed, avgPace));
      }
    }
    pathIndex = progressIndex(course.path, fix.at, pathIndex);
    if (joined) _checkCourse(toPath); // 코스로 가는 중에는 "벗어났어요"를 울리지 않음
    notifyListeners();
  }

  void _checkCourse(double toPath) {
    if (!_watch.update(toPath)) return;
    offCourse = _watch.off;
    if (offCourse) {
      device.vibrate();
      _say('코스를 벗어났어요');
    } else {
      _say('코스로 돌아왔어요');
    }
  }

  /// 시간을 흘리기 시작 (첫 위치가 오면 그 자리부터)
  void _begin() {
    phase = RunPhase.running;
    _since = _now();
    _startTicker();
    _say('달리기를 시작해요');
  }

  void _onError(Object e) {
    final msg = e is LocateException ? e.message : '위치를 받지 못했어요.';
    if (phase == RunPhase.starting) {
      _stop();
      phase = RunPhase.ready;
      error = msg;
    } else {
      gpsWarning = msg;
      _last = null; // 끊긴 동안 움직인 거리를 한 번에 더하지 않게: 다시 잡히면 새 선
    }
    notifyListeners();
  }

  void _say(String text) {
    if (voiceOn) device.speak(text);
  }

  void _startTicker() {
    _ticker?.cancel();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) => notifyListeners());
  }

  void _stop() {
    _sub?.cancel();
    _sub = null;
    _compassSub?.cancel();
    _compassSub = null;
    _ticker?.cancel();
    _ticker = null;
    _retry?.cancel();
    _retry = null;
  }

  @override
  void dispose() {
    _stop();
    super.dispose();
  }
}
