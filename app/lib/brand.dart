/// 서비스 이름과 화면 문구. 웹(web/src/lib/brand.ts)과 같은 글을 씁니다. 바꿀 때는 여기만 고치세요.
class Brand {
  static const String name = '제주오름';
  static const String tagline = '오름 둘레를 달리는 제주 러닝 코스';
  static const String greeting = '오늘은 어느 오름을 달려 볼까요?';
  static const String intro = '실제 걷는 길을 따라 출발점으로 돌아오는 한 바퀴 코스예요.';
  static const String searchHint = '검색하기';
}

/// 코스 상세의 ✓(완주) 버튼 글자 (웹 brand.ts 의 COURSE_MARKS 와 같음). 눌러도 글자는 그대로, 겉(초록 바탕)만 바뀜
class CourseMarksText {
  static const String ran = '완주';
  static String more(int n) => '더보기 ($n개 더)'; // 내 코스 목록이 길 때 (웹 brand.ts 와 같음)
  static const String less = '접기';
}

/// 오른쪽 위 프로필 버튼을 누르면 뜨는 말풍선 메뉴 (웹 brand.ts 의 PROFILE_MENU 와 같음)
class ProfileMenuText {
  static const String title = '내 프로필 메뉴';
  static const String guest = '비회원';
  static const String edit = '프로필 수정';
  static const String editHint = '그림 · 몸무게 · 페이스';
  static const String dark = '다크 모드';
  static const String mine = '내 코스';
  static const String recommend = '내 맞춤 추천 코스';
  static const String recommendHint = '먼저 프로필을 저장해 주세요';
  static const String about = '기준 안내';
  static const String aboutHint = '시간 · 칼로리 계산 기준';
  static const String share = '친구에게 알려 주기';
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
  // 본인 키 칸은 대부분 쓸 일이 없어 "고급" 으로 작게 (무료를 다 쓰면 크게 열림)
  static const String keyAdvanced = '고급: 무료를 다 쓰면 내 Gemini 키로 계속 묻기';
  // 평소엔 위 글도 가리고 열쇠 단추만 (누르면 글이 나옴)
  static const String keyButton = '내 Gemini 키 (고급)';
  static const String keyHide = '고급 줄 가리기';
  static const String keyHelp =
      '무료 3번을 다 쓰면 본인 키로 계속 물어볼 수 있어요. 키는 이 휴대폰에만 저장되고, 질문할 때만 서버로 보내며 서버에는 저장하지 않아요. 키는 Google AI Studio 에서 만들 수 있어요.';
}

/// 로그인 문구 (구글 로그인은 후기 쓴 사람을 확인하는 데만 씀)
class LoginText {
  static const String google = '로그인하고 후기 쓰기';
  static const String notConfigured = '후기 쓰기는 준비 중이에요. 다른 사람의 후기는 읽을 수 있어요.';
  static const String devLogin = '로컬 테스트 로그인';
  static const String openFailed = '로그인 창을 열지 못했어요. 잠시 후 다시 시도해 주세요.';
  static const String welcomeGoogle = 'Google 로 계속하기';
  static const String welcomeGoogleSoon = 'Google 로 계속하기 (준비 중)';
  static const String signIn = '구글로 로그인';
  static const String signOut = '로그아웃';
  static const String guest = '비회원';
  static const String member = '회원';
  static const String canSignIn = '구글로 로그인하면 후기를 쓸 수 있어요. 내 정보는 이 휴대폰에만 저장돼요.';
  static const String soon = '로그인(구글)은 준비 중이에요. 내 정보는 이 휴대폰에만 저장돼요.';
}

/// 오프라인 저장 문구 (오름 안은 통신이 약해 코스와 둘레 지도를 미리 받아 둠)
/// 내 코스의 "워치 기록" 칸 (Health Connect — 삼성 헬스 · 갤럭시 워치 등). 앱에만 있음
class WatchText {
  static const String title = '워치 기록';
  static const String loading = '워치 기록을 읽는 중이에요...';
  static const String intro = '삼성 헬스 · 갤럭시 워치처럼 Health Connect 에 기록하는 앱의 최근 30일 달리기를 가져와요. 기록은 이 휴대폰에서 읽기만 하고 서버에 올리지 않아요.';
  static const String what = '읽는 것: 운동(달리기) · 거리 · 심박 · 운동 경로';
  static const String connect = '워치 기록 가져오기';
  static const String denied = '권한을 허용하지 않아서 기록을 읽지 못했어요. 다시 누르거나 Health Connect 앱 → 앱 권한 → 제주오름에서 허용해 주세요.';
  static const String retryAccess = '다시 허용하기';
  static const String needsUpdate = '워치 기록을 읽으려면 Health Connect 가 필요해요. 설치하거나 업데이트한 뒤 돌아와 주세요.';
  static const String install = 'Health Connect 설치';
  static const String recheck = '다시 확인';
  static const String unavailable = '이 휴대폰에서는 Health Connect 를 쓸 수 없어서 워치 기록을 가져올 수 없어요.';
  static const String empty = '최근 30일에 달리기 기록이 없어요. 삼성 헬스 → 설정 → Health Connect 에서 운동 기록 공유가 켜져 있는지 확인해 주세요.';
  static const String error = '워치 기록을 읽지 못했어요.';
  static const String retry = '다시 시도';
  static const String routeConsent = '경로를 보려면 Health Connect → 앱 권한 → 제주오름 → 운동 경로를 "항상 허용"으로 바꿔 주세요.';
  static String matched(String names) => '$names 코스를 한 바퀴 돌았어요 · ✓ 완주로 표시했어요';
}

class OfflineText {
  static const String save = '오프라인 저장';
  static const String saved = '저장됨';
  static const String remove = '지우기';
  static const String resave = '다시 저장';
  static const String retry = '다시 시도';
  static const String hint = '오름 안은 통신이 약해요. 코스와 둘레 지도를 이 휴대폰에 받아 두면 인터넷 없이 볼 수 있어요.';
  static const String saving = '코스와 지도를 받는 중';
  static const String stale = '저장한 지 30일이 지났어요. 길·출입 안내가 바뀌었을 수 있어요.';
  static const String group = '오프라인 저장한 코스';
  static const String groupEmpty = '코스 상세에서 "오프라인 저장"을 누르면 여기에 모여요. 인터넷 없이도 열 수 있어요.';
  static String banner(String date) => '오프라인 저장본이에요 ($date 저장)';
}

/// 첫 화면 "오늘 달리기 좋은 코스" 카드 (웹 brand.ts 의 TODAY_PICK 과 같음)
/// 코스 찾기 "내 위치" — 근처에 코스가 없을 때 안내 (웹 brand.ts MY_LOCATION 과 같음)
class MyLocationText {
  static String noneNear(int km) => '내 위치 ${km}km 안에 코스가 없어요';
  static const String nearest = '가장 가까운 코스';
  static const String directions = '출발점 길 안내';
}

class TodayPickText {
  static const String title = '오늘 달리기 좋은 코스';
}

/// 기준 안내 "자료 출처" 밑 게임 배너 (웹 brand.ts GAME_BANNER 와 같은 문구).
/// 게임 "제주를 찾아서"는 웹 사이트 안(web/public/game)에 함께 올라가 있어서, 웹 주소 뒤에 [path] 를 붙여
/// 앱 안 전체 화면(GameScreen, WebView)으로 엽니다.
class GameBannerText {
  static const String title = '제주를 찾아서';
  static const String alt = '제주를 찾아서 — 제주도를 배경으로 한 보스전 게임 하러 가기';
  // 웹 서버(Next.js)는 폴더 주소에 index.html 을 붙여 주지 않아 파일 이름까지 적음
  static const String path = '/game/index.html';
  static const String cta = '플레이 하러 가기 ▶'; // 배너 오른쪽 아래에서 숨 쉬듯 움직이는 칩 (웹 GAME_BANNER.cta 와 같음)
  static const String wideImage = 'assets/banner/jeju-game-wide.webp'; // 4:1, 넓은 화면(태블릿)
  static const String mobileImage = 'assets/banner/jeju-game-mobile.webp'; // 3:1, 휴대폰
  static const String openFailed = '게임을 열지 못했어요. 잠시 후 다시 시도해 주세요.';
  static const String loading = '게임을 불러오는 중이에요...';
  static const String loadFailed = '게임을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';

  /// 웹 주소(Config.webUrl)에 게임 경로를 붙인 주소. 끝의 / 는 겹치지 않게 뗌
  static String url(String webUrl) {
    var base = webUrl.trim();
    while (base.endsWith('/')) {
      base = base.substring(0, base.length - 1);
    }
    return '$base$path';
  }
}
