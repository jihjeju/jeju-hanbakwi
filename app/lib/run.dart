// 달리기 기록 계산 (순수 함수 — 화면·GPS 없이 테스트: test/run_test.dart).
// 위치는 코스 길과 같은 [경도, 위도] 모양(Pt)으로 다룹니다. 거리는 route.dart 의 distanceM(하버사인).

import 'dart:math' as math;

import 'format.dart' show shortLabel;
import 'models/course.dart';
import 'profile.dart' show formatPace;
import 'route.dart';

/// 코스에서 이만큼(m) 넘게 떨어지면 "벗어남"
const double offCourseM = 50;

/// 벗어남 알림: 연속 몇 번 벗어나야 울리고, 연속 몇 번 돌아와야 닫는지.
/// GPS 값이 한 번 튀었다고 울리지 않게 하려는 것 (1초에 한 번쯤 위치가 들어옴)
const int offCourseAfter = 3;
const int backOnCourseAfter = 2;

/// 완주로 칠 조건: 코스 길의 90% 이상을 지나고, 코스 거리의 90% 이상 달림.
/// 출발점이 아니라 코스 어디서 시작해도, 어느 방향으로 돌아도 한 바퀴를 돌면 완주예요.
const double finishRatio = 0.9;

/// 한 바퀴 진행률: 코스 길을 이 간격(m)의 점으로 나누고, 점에서 [lapPassM] 안을 지나면 "지났다"고 봄
/// (40m: GPS 오차는 넘고, 좁게 붙은 코스 양쪽 길을 한 번에 지난 것으로 치지 않을 만큼)
const double lapStepM = 20;
const double lapPassM = 40;

/// 시작할 때 코스에서 이보다 멀면 "코스까지 ○○" 안내 + 길 안내를 보여 줌(기록은 바로 시작). GPS 오차·주차장 거리를 생각해 넉넉히 300m
const double farFromCourseM = 300;

/// GPS 잡음 거르기: 이보다 짧게 움직이면 제자리 흔들림으로 보고 거리에 넣지 않음,
/// 이보다 빠르면(초속 m) 튄 값으로 보고 버림 (초속 12m = 시속 43km, 사람이 달릴 수 없는 빠르기)
const double minStepM = 5;
const double maxSpeedMps = 12;

/// 위치 하나: 자리와 받은 때
typedef Fix = ({Pt at, DateTime time});

/// 지나온 거리·시간 한 점 (현재 페이스 계산용)
typedef Split = ({double m, Duration t});

/// 점 p 에서 선분 ab 까지 가장 짧은 거리(m).
/// 제주처럼 좁은 범위에서는 위도에 맞춰 경도를 줄인 평면으로 보아도 오차가 작습니다.
double distanceToSegmentM(Pt p, Pt a, Pt b) {
  final k = math.cos(p[1] * math.pi / 180); // 경도 1도의 길이는 위도가 높을수록 짧아짐
  const mPerDeg = 111320.0;
  double x(Pt q) => (q[0] - p[0]) * k * mPerDeg;
  double y(Pt q) => (q[1] - p[1]) * mPerDeg;
  final ax = x(a), ay = y(a), bx = x(b), by = y(b);
  final dx = bx - ax, dy = by - ay;
  final len2 = dx * dx + dy * dy;
  // p(원점)를 선분에 내린 발의 자리 t (0 = a, 1 = b). 선분 밖이면 가까운 끝점
  final t = len2 == 0 ? 0.0 : (-(ax * dx + ay * dy) / len2).clamp(0.0, 1.0);
  final cx = ax + dx * t, cy = ay + dy * t;
  return math.sqrt(cx * cx + cy * cy);
}

/// 점 p 에서 코스 길까지 가장 짧은 거리(m). 길이 없으면 무한대
double distanceToPathM(Pt p, List<Pt> path) {
  if (path.isEmpty) return double.infinity;
  if (path.length == 1) return distanceM(p, path.first);
  var best = double.infinity;
  for (var i = 1; i < path.length; i++) {
    best = math.min(best, distanceToSegmentM(p, path[i - 1], path[i]));
  }
  return best;
}

/// 새 위치를 기록에 넣을지: 'add'(거리에 더함) · 'skip'(제자리 흔들림, 버림) · 'jump'(튄 값, 버림)
String classifyStep(Fix last, Fix next) {
  final d = distanceM(last.at, next.at);
  if (d < minStepM) return 'skip';
  final sec = next.time.difference(last.time).inMilliseconds / 1000;
  if (sec > 0 && d / sec > maxSpeedMps) return 'jump';
  return 'add';
}

/// 이번에 지난 km 들 (예: 990m → 2010m 면 [1, 2])
List<int> kmCrossed(double beforeM, double afterM) => [
  for (var km = beforeM ~/ 1000 + 1; km * 1000 <= afterM; km++) km,
];

/// 평균 페이스: 1km 에 몇 초. 아직 50m 도 안 달렸으면 null (처음엔 값이 크게 흔들려서)
double? averagePace(double meters, Duration elapsed) =>
    meters < 50 ? null : elapsed.inMilliseconds / 1000 / (meters / 1000);

/// 현재 페이스: 최근 [window]m 를 달린 빠르기 (1km 에 몇 초). 기록이 모자라면 null
double? currentPace(List<Split> splits, {double window = 200}) {
  if (splits.length < 2) return null;
  final last = splits.last;
  var i = splits.length - 2;
  while (i > 0 && last.m - splits[i].m < window) {
    i--;
  }
  final m = last.m - splits[i].m;
  final sec = (last.t - splits[i].t).inMilliseconds / 1000;
  if (m < 30 || sec <= 0) return null;
  return sec / (m / 1000);
}

/// 완주 판정: 코스 길의 90% 이상을 지났고([lapRatio]), 코스 거리의 90% 이상 달렸는지.
/// (갔다 되돌아오는 길은 가는 길만으로도 점을 다 지나므로 거리도 함께 봄)
bool isCourseFinished({required double lapRatio, required double runM, required int courseM}) =>
    courseM > 0 && lapRatio >= finishRatio && runM >= courseM * finishRatio;

/// 완주하는 법 한 줄. 줄인 코스(왕복)는 한 바퀴가 아니라 갔다가 돌아와야 함
String finishHint(int? shortKm) =>
    shortKm == null ? '코스 어디서든 한 바퀴 돌면 완주예요' : '${shortLabel(shortKm)}: 반환점까지 갔다가 돌아오면 완주예요';

/// 진행률 글: "한 바퀴 40%", 줄인 코스는 "코스 길 40%"
String lapText(double lapRatio, int? shortKm) => '${shortKm == null ? '한 바퀴' : '코스 길'} ${(lapRatio * 100).floor()}%';

/// 끝낸 뒤 요약 글. 줄인 코스(왕복, [shortKm])를 완주하면 원래 코스를 다 달린 게 아니라서 ✓ 완주는 찍지 않음
String runResultText({required bool completed, required double lapRatio, int? shortKm}) {
  final pct = (lapRatio * 100).floor();
  if (shortKm != null) {
    return completed
        ? '${shortLabel(shortKm)} 완주했어요!\n줄인 코스라 원래 코스의 ✓ 완주는 찍지 않아요.'
        : '이번엔 완주로 치지 않았어요. (코스 길 $pct%)\n${shortLabel(shortKm)} 코스를 끝까지 갔다가 돌아오면 완주예요.';
  }
  return completed
      ? '완주했어요! ✓ 완주를 찍었어요.\n내 코스의 배지와 지도 왕관에 바로 보여요.'
      : '이번엔 완주로 치지 않았어요. (한 바퀴 $pct%)\n코스 어디서 시작해도 코스 길의 90% 이상을 돌면 ✓ 완주가 찍혀요.';
}

/// 코스 길을 [stepM] 간격 점으로 나눔 (한 바퀴 진행률을 셀 때)
List<Pt> lapPoints(List<Pt> path, {double stepM = lapStepM}) {
  if (path.length < 2) return [...path];
  final out = <Pt>[path.first];
  for (var i = 1; i < path.length; i++) {
    final a = path[i - 1], b = path[i];
    final n = math.max(1, (distanceM(a, b) / stepM).ceil());
    for (var k = 1; k <= n; k++) {
      final t = k / n;
      out.add([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/// 한 바퀴 진행: 코스 점마다 지났는지 셉니다. 시작한 자리·도는 방향과 상관없이 지난 점만 셈
class LapProgress {
  LapProgress(List<Pt> path) : points = lapPoints(path) {
    _passed = List.filled(points.length, false);
  }

  final List<Pt> points;
  late final List<bool> _passed;
  int _count = 0;

  /// 지난 비율 0~1
  double get ratio => points.isEmpty ? 0 : _count / points.length;

  /// 이 자리 둘레([lapPassM] 안)의 코스 점을 "지남"으로 표시
  void pass(Pt at) {
    for (var i = 0; i < points.length; i++) {
      if (!_passed[i] && distanceM(at, points[i]) <= lapPassM) {
        _passed[i] = true;
        _count++;
      }
    }
  }
}

/// 화면용 시간: 6:20 · 1:02:03
String formatClock(Duration d) {
  final h = d.inHours, m = d.inMinutes % 60, s = d.inSeconds % 60;
  String two(int n) => n.toString().padLeft(2, '0');
  return h > 0 ? '$h:${two(m)}:${two(s)}' : '$m:${two(s)}';
}

/// 화면용 페이스: 6'20" (값이 없으면 -'--"). 모양은 프로필의 formatPace 와 같음
String formatRunPace(double? secPerKm) {
  if (secPerKm == null || !secPerKm.isFinite || secPerKm > 3600) return "-'--\"";
  return formatPace(secPerKm.round());
}

/// 화면용 거리: 1.23km (달리기 중엔 소수 둘째 자리까지)
String formatRunKm(double m) => '${(m / 1000).toStringAsFixed(2)}km';

/// 읽어 줄 시간: "6분 20초" · "1시간 2분 3초" · "45초"
String spokenDuration(Duration d) {
  final h = d.inHours, m = d.inMinutes % 60, s = d.inSeconds % 60;
  return [if (h > 0) '$h시간', if (m > 0) '$m분', if (s > 0 || (h == 0 && m == 0)) '$s초'].join(' ');
}

/// 1km 마다 읽어 줄 말: "1킬로미터, 6분 20초, 평균 페이스 6분 20초"
String kmAnnouncement(int km, Duration elapsed, double? pace) {
  final p = pace == null ? '' : ', 평균 페이스 ${spokenDuration(Duration(seconds: pace.round()))}';
  return '$km킬로미터, ${spokenDuration(elapsed)}$p';
}

/// 코스 벗어남 알림 상태 (연속 횟수를 세는 작은 장치). update 가 true 를 돌려주면 상태가 바뀐 것
class OffCourseWatch {
  bool off = false;
  int _outRun = 0; // 연속으로 벗어난 횟수
  int _inRun = 0; // 연속으로 돌아온 횟수

  /// 코스까지 거리(m)를 넣으면 알림을 켜거나 끕니다. 바뀌었으면 true
  bool update(double distanceToCourse) {
    if (distanceToCourse > offCourseM) {
      _outRun++;
      _inRun = 0;
      if (!off && _outRun >= offCourseAfter) return off = true;
    } else {
      _inRun++;
      _outRun = 0;
      if (off && _inRun >= backOnCourseAfter) {
        off = false;
        return true;
      }
    }
    return false;
  }

  void reset() {
    off = false;
    _outRun = 0;
    _inRun = 0;
  }
}
