import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/course.dart';
import '../watch.dart';
import '../watch_reader.dart';
import 'course_marks_controller.dart';
import 'safe_notifier.dart';

/// 워치 기록 칸이 보여 줄 상태
enum WatchState {
  loading, // 확인하는 중 · 읽는 중
  unavailable, // 이 휴대폰에서는 Health Connect 를 못 씀
  needsUpdate, // Health Connect 설치·업데이트 필요
  needsAccess, // 아직 허용 전 (권한 설명 + 가져오기 버튼)
  denied, // 권한 창에서 허용하지 않음
  ready, // 기록을 읽음 (비어 있을 수도 있음)
  error, // 읽다가 실패
}

/// 내 코스의 "워치 기록" 칸: Health Connect 상태 확인 → 권한 → 최근 달리기 읽기 →
/// 경로가 코스를 한 바퀴 돌았으면 ✓ 완주를 자동으로 찍음.
class WatchController extends ChangeNotifier with SafeNotifier {
  WatchController({required this.reader, required this.api, required this.marks});

  final WatchReader reader;
  final ApiClient api;
  final CourseMarksController marks;

  WatchState state = WatchState.loading;
  List<WatchRun> runs = const [];

  /// 달리기 번호 → 그 달리기로 한 바퀴 돈 코스들 (자동으로 ✓ 완주를 찍은 코스)
  Map<String, List<CourseSummary>> matched = const {};

  /// 처음 화면을 열 때: 권한 창은 띄우지 않고, 이미 허용했으면 바로 읽음
  Future<void> load() async {
    _set(WatchState.loading);
    try {
      final a = await reader.availability();
      if (isDisposed) return;
      if (a == WatchAvailability.unavailable) return _set(WatchState.unavailable);
      if (a == WatchAvailability.needsUpdate) return _set(WatchState.needsUpdate);
      if (!await reader.hasAccess()) return _set(WatchState.needsAccess);
      await _read();
    } catch (_) {
      _set(WatchState.error); // 플러그인 오류가 나도 내 코스 화면은 그대로
    }
  }

  bool _asking = false; // 권한 창이 떠 있는 동안 (그 창에서 돌아올 때의 recheck 와 겹치지 않게)

  /// 앱으로 돌아왔을 때: Health Connect 설정에서 허용하거나 설치하고 왔을 수 있으니, 아직 못 읽은 상태면 다시 확인
  Future<void> recheck() async {
    const waiting = {WatchState.needsAccess, WatchState.denied, WatchState.needsUpdate};
    if (_asking || !waiting.contains(state)) return;
    await load();
  }

  /// "워치 기록 가져오기": Health Connect 권한 창 → 허용하면 읽음
  Future<void> connect() async {
    _asking = true;
    try {
      final ok = await reader.requestAccess();
      _asking = false;
      if (isDisposed) return;
      if (!ok) return _set(WatchState.denied);
      _set(WatchState.loading);
      await _read();
    } catch (_) {
      _asking = false;
      _set(WatchState.error);
    }
  }

  Future<void> install() => reader.install();

  Future<void> _read() async {
    final list = await reader.recentRuns();
    if (isDisposed) return;
    runs = list;
    _set(WatchState.ready);
    await _matchCourses();
  }

  /// 경로가 있는 달리기마다 출발점 가까운 코스를 서버에서 받아 한 바퀴 돌았는지 견줌.
  /// 서버가 꺼져 있으면 조용히 넘어감(목록은 이미 보임)
  Future<void> _matchCourses() async {
    final out = <String, List<CourseSummary>>{};
    for (final r in runs.where((r) => r.route.length >= 2)) {
      try {
        final near = await api.getCourses(sort: 'near', lat: r.route.first[1], lng: r.route.first[0], size: nearbyCourseCount);
        if (isDisposed) return;
        final ids = coveredCourses(r, near.items);
        if (ids.isEmpty) continue;
        out[r.id] = near.items.where((c) => ids.contains(c.id)).toList();
        ids.forEach(marks.markRan);
      } catch (_) {
        // 서버 오류 · 응답 모양 바뀜: 겹침 확인만 건너뜀
      }
    }
    if (isDisposed || out.isEmpty) return;
    matched = out;
    notifyListeners();
  }

  void _set(WatchState s) {
    state = s;
    notifyListeners();
  }
}
