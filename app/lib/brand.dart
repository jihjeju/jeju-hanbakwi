/// 서비스 이름과 화면 문구. 웹(web/src/lib/brand.ts)과 같은 글을 씁니다. 바꿀 때는 여기만 고치세요.
class Brand {
  static const String name = '제주오름';
  static const String tagline = '오름 둘레를 달리는 제주 러닝 코스';
  static const String greeting = '오늘은 어느 오름을 달려 볼까요?';
  static const String intro = '실제 걷는 길을 따라 출발점으로 돌아오는 한 바퀴 코스예요.';
  static const String searchHint = '검색하기';
}

/// 러닝 코스 코치 챗봇 문구 (웹 brand.ts 의 COACH 와 같음)
class Coach {
  static const String title = '러닝 코스 코치';
  static const String intro = '달리고 싶은 조건을 말로 알려 주세요. 제주오름의 코스 중에서 골라 이유·예상 시간·출입 주의·팁과 함께 추천해요.';
  static const String placeholder = '예) 초보인데 1시간 안쪽, 제주시 근처';
  static const List<String> examples = [
    '초보인데 1시간 안쪽, 제주시 근처, 오르막 적은 코스',
    '오늘 비 오는데 짧게 뛸 곳',
    '서귀포에서 10km 넘게 힘들게 뛰고 싶어',
  ];
  static const String ruleBadge = '간단 추천';
  static const String ruleHelp = 'AI 를 쓸 수 없어 조건으로만 고른 답이에요.';
}
