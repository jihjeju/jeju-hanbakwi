// 기업 주제 화면의 순수 계산. 화면 없이 테스트할 수 있게 따로 뺐습니다.

import 'models/topic.dart';

/// 구간 · 종류로 거릅니다. null 이면 그 조건은 거르지 않습니다(= 전체).
List<CoastSpot> filterCoast(List<CoastSpot> items, {String? section, String? kind}) => [
      for (final i in items)
        if ((section == null || i.section == section) && (kind == null || i.kind == kind)) i,
    ];

/// 앞뒤로 넘길 때의 인덱스. 끝에서 처음으로(처음에서 끝으로) 돌아옵니다.
/// 곳이 하나도 없으면 0 입니다(0 으로 나누는 일을 피합니다).
int stepIndex(int index, int delta, int length) {
  if (length <= 0) return 0;
  // Dart 의 % 는 음수 피연산자에도 0 이상 값을 돌려줍니다.
  return (index + delta) % length;
}

/// 퀴즈에서 가장 많이 고른 테마. 같으면 먼저 고른 것, 아무것도 없으면 null.
String? quizResult(List<String> answers) {
  if (answers.isEmpty) return null;
  final counts = <String, int>{};
  for (final a in answers) {
    counts[a] = (counts[a] ?? 0) + 1;
  }
  String? best;
  for (final a in answers) {
    // 먼저 고른 순서로 훑으며 "더 많을 때만" 바꾸므로, 같으면 먼저 고른 것이 남습니다.
    if (best == null || counts[a]! > counts[best]!) best = a;
  }
  return best;
}

/// 달 목록을 "12 · 1 · 2 · 3월" 처럼 한 줄로 만듭니다(꽃 · 제철 표시용).
String monthsText(List<int> months) => months.isEmpty ? '' : '${months.join(' · ')}월';
