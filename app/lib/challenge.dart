// 완주 도전 배지: 완주한 코스(✓)만으로 계산합니다(서버·기록 없이). 웹 lib/challenge.ts 와 같은 표·같은 답.
// 런데이의 "도전"처럼 다음 목표를 보여 주려고 만들었습니다. 화면은 widgets/challenges.dart.
import 'models/course.dart';

class Challenge {
  const Challenge({required this.key, required this.title, required this.hint, required this.goal, required this.now, required this.unit, required this.done});
  final String key;
  final String title;
  final String hint; // 무엇을 하면 받는지
  final num goal;
  final num now; // 지금까지 (goal 을 넘지 않게 자름)
  final String unit;
  final bool done;
}

typedef _Measure = num Function(List<CourseSummary> ran);

/// 도전 목록 표 — 한 줄 더하면 배지가 하나 늘어납니다. (웹과 같은 순서·같은 목표)
final List<({String key, String title, String hint, num goal, String unit, _Measure measure})> _rules = [
  (key: 'first', title: '첫 완주', hint: '코스 1개 완주', goal: 1, unit: '개', measure: (r) => r.length),
  (key: 'oreum5', title: '오름 다섯 곳', hint: '서로 다른 오름 5곳 지나기', goal: 5, unit: '곳', measure: _oreumCount),
  (key: 'oreum10', title: '오름 열 곳', hint: '서로 다른 오름 10곳 지나기', goal: 10, unit: '곳', measure: _oreumCount),
  (key: 'oreum30', title: '오름 서른 곳', hint: '서로 다른 오름 30곳 지나기', goal: 30, unit: '곳', measure: _oreumCount),
  (key: 'km10', title: '10km 달림', hint: '완주한 코스 거리 합 10km', goal: 10, unit: 'km', measure: _totalKm),
  (key: 'km50', title: '50km 달림', hint: '완주한 코스 거리 합 50km', goal: 50, unit: 'km', measure: _totalKm),
  // 한라산 높이 1,947m — 제주다운 목표
  (key: 'halla', title: '한라산만큼 오르기', hint: '오르막 합 1,947m', goal: 1947, unit: 'm', measure: (r) => r.fold<int>(0, (s, c) => s + c.ascentM)),
  (key: 'link', title: '오름 잇기', hint: '오름 잇기 코스 1개 완주', goal: 1, unit: '개', measure: (r) => r.where((c) => c.kind == 'link').length),
  (key: 'hard', title: '어려움 정복', hint: '어려움 코스 1개 완주', goal: 1, unit: '개', measure: (r) => r.where((c) => c.difficulty == '어려움').length),
];

/// 거리 합(km, 소수 첫째 자리에서 버림 — 9.96km 를 10km 로 올려 주지 않게)
num _totalKm(List<CourseSummary> ran) => (ran.fold<int>(0, (s, c) => s + c.distanceM) ~/ 100) / 10;

/// 지나간 서로 다른 오름 수 (같은 오름을 여러 코스로 지나도 한 번)
num _oreumCount(List<CourseSummary> ran) => {for (final c in ran) ...c.via}.length;

/// 완주한 코스들 → 배지 목록 (같은 코스가 두 번 들어와도 한 번만 셈)
List<Challenge> challenges(List<CourseSummary> ran) {
  final unique = {for (final c in ran) c.id: c}.values.toList();
  return [
    for (final r in _rules)
      () {
        final value = r.measure(unique);
        return Challenge(key: r.key, title: r.title, hint: r.hint, goal: r.goal, now: value > r.goal ? r.goal : value, unit: r.unit, done: value >= r.goal);
      }(),
  ];
}

/// 받은 배지 수
int doneCount(List<Challenge> list) => list.where((c) => c.done).length;

/// 진행 글 "786 / 1,947m" (천 단위 쉼표, 정수면 소수점 없이)
String progressText(Challenge c) => '${_num(c.now)} / ${_num(c.goal)}${c.unit}';

String _num(num v) {
  final text = v == v.roundToDouble() ? v.round().toString() : v.toStringAsFixed(1);
  return text.replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');
}
