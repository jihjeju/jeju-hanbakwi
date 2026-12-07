// 워치 기록 계산 (순수 함수 — 휴대폰·Health Connect 없이 테스트: test/watch_test.dart).
// 삼성 헬스 · 갤럭시 워치 같은 앱이 Health Connect 에 쓴 달리기를 읽어 와서, 여기서 거리·페이스·심박을 정리합니다.
// 위치는 코스 길과 같은 [경도, 위도] 모양(Pt)으로 다룹니다.

import 'models/course.dart';
import 'route.dart';
import 'run.dart';

/// 워치 기록을 이만큼 지난 날부터 읽음. Health Connect 는 권한을 준 날부터 30일 전까지만 읽게 해 줌
const int watchDays = 30;

/// 겹치는 코스를 찾을 때 달리기 출발점 근처에서 이만큼의 코스만 견줘 봄 (서버 /courses 가까운 순)
const int nearbyCourseCount = 10;

/// 달리기 기록 하나 (Health Connect 의 운동 기록에서 달리기만)
class WatchRun {
  const WatchRun({
    required this.id,
    required this.start,
    required this.end,
    this.distanceM,
    this.heartRates = const [],
    this.route = const [],
    this.source = '',
    this.device,
    this.routeNeedsConsent = false,
  });

  final String id; // Health Connect 기록 번호 (경로와 이어 붙이는 데 씀)
  final DateTime start;
  final DateTime end;
  final double? distanceM; // 기록한 앱이 적은 거리. 없으면 경로 길이로
  final List<num> heartRates; // 달리는 동안의 심박(bpm) 값들
  final List<Pt> route; // 지나온 길 [경도, 위도]. 러닝머신이나 경로 권한이 없으면 비어 있음
  final String source; // 기록한 앱 (예: com.sec.android.app.shealth)
  final String? device; // 기록한 기기 모델 (예: SM-R930) — 없을 수도 있음
  final bool routeNeedsConsent; // 경로는 있지만 "운동 경로" 항상 허용이 필요함

  Duration get duration => end.difference(start);
}

/// 거리: 앱이 적은 거리가 있으면 그것, 없으면 경로 길이. 둘 다 없으면 0
double runDistanceM(WatchRun r) {
  final d = r.distanceM;
  if (d != null && d > 0) return d;
  return routeLengthM(r.route);
}

/// 경로 길이(m): 점과 점 사이 거리의 합
double routeLengthM(List<Pt> route) {
  var sum = 0.0;
  for (var i = 1; i < route.length; i++) {
    sum += distanceM(route[i - 1], route[i]);
  }
  return sum;
}

/// 평균 페이스(1km 에 몇 초). 달리기 화면과 같은 averagePace 를 씀 — 50m 도 안 되면 null
double? runPace(WatchRun r) => averagePace(runDistanceM(r), r.duration);

/// 평균 심박(bpm, 반올림). 값이 없거나 말이 안 되는 값(0 이하 · 250 넘음)은 빼고, 남은 게 없으면 null
int? averageBpm(List<num> values) {
  final ok = values.where((v) => v > 0 && v <= 250).toList();
  if (ok.isEmpty) return null;
  return (ok.fold<num>(0, (a, b) => a + b) / ok.length).round();
}

/// 이 달리기가 이 코스를 한 바퀴 돌았나 — 달리기 화면의 완주 규칙과 같음:
/// 코스 길을 20m 점으로 나눠 90% 이상의 점 [lapPassM] 안을 지나고, 코스 거리의 90% 이상 달림([isCourseFinished]).
/// 워치 경로는 점 사이가 벌어져 있을 수 있어서, 경로 "점"이 아니라 경로 "선"까지의 거리로 잽니다.
bool runCoversCourse(List<Pt> route, List<Pt> courseShape, int courseM, {double? runM}) {
  if (route.length < 2 || courseShape.length < 2) return false;
  final points = lapPoints(courseShape);
  final passed = points.where((p) => distanceToPathM(p, route) <= lapPassM).length;
  return isCourseFinished(lapRatio: passed / points.length, runM: runM ?? routeLengthM(route), courseM: courseM);
}

/// 견줘 볼 코스 중에서 이 달리기가 한 바퀴 돈 코스들 (코스 번호 목록)
List<int> coveredCourses(WatchRun r, List<CourseSummary> courses) => [
  for (final c in courses)
    if (runCoversCourse(r.route, c.shape, c.distanceM, runM: runDistanceM(r))) c.id,
];

/// 화면용 날짜: "12월 7일 (일) 06:30"
String formatRunDate(DateTime t) {
  const days = ['월', '화', '수', '목', '금', '토', '일'];
  String two(int n) => n.toString().padLeft(2, '0');
  return '${t.month}월 ${t.day}일 (${days[t.weekday - 1]}) ${two(t.hour)}:${two(t.minute)}';
}

/// 화면용 기록한 곳: 기기 모델이 있으면 그것, 없으면 앱 이름(잘 아는 앱은 한국어 이름)
String sourceLabel(WatchRun r) {
  final d = r.device?.trim() ?? '';
  final app = switch (r.source) {
    'com.sec.android.app.shealth' => '삼성 헬스',
    'com.google.android.apps.fitness' => 'Google 피트니스',
    'com.garmin.android.apps.connectmobile' => 'Garmin Connect',
    'com.strava' => 'Strava',
    '' => '',
    _ => r.source,
  };
  if (d.isEmpty) return app;
  return app.isEmpty ? d : '$app · $d';
}
