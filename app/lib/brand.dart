/// 서비스 이름과 화면 문구. 웹(web/src/lib/brand.ts)과 같은 글을 씁니다. 바꿀 때는 여기만 고치세요.
class Brand {
  static const String name = '제주오름';
  static const String tagline = '오름 둘레를 달리는 제주 러닝 코스';
  static const String greeting = '오늘은 어느 오름을 달려 볼까요?';
  static const String intro = '실제 걷는 길을 따라 출발점으로 돌아오는 한 바퀴 코스예요.';
  static const String searchHint = '검색하기';
}

/// 코스 상세의 ✓(완주) 버튼 글자 (웹 brand.ts 의 COURSE_MARKS 와 같음)
class CourseMarksText {
  static const String ranOff = '완주 표시';
  static const String ranOn = '완주했어요';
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
  static const String keyHelp =
      '무료 3번을 다 쓰면 본인 키로 계속 물어볼 수 있어요. 키는 이 휴대폰에만 저장되고, 질문할 때만 서버로 보내며 서버에는 저장하지 않아요. 키는 Google AI Studio 에서 만들 수 있어요.';
}

/// 로그인 문구 (구글 로그인은 후기 쓴 사람을 확인하는 데만 씀)
class LoginText {
  static const String google = '로그인하고 후기 쓰기';
  static const String notConfigured = '로그인 설정이 아직 없어요. 후기는 읽을 수 있어요.';
  static const String devLogin = '로컬 테스트 로그인';
  static const String openFailed = '로그인 창을 열지 못했어요. 잠시 후 다시 시도해 주세요.';
}
