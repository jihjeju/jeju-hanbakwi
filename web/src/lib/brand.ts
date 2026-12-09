// 서비스 이름과 문구를 한 곳에 모았습니다. 브랜드를 바꾸려면 여기만 고치세요.
export const BRAND = {
  name: "제주오름",
  tagline: "오름 둘레를 달리는 제주 러닝 코스",
  description: "제주 오름 주변의 러닝 코스를 거리·난이도·가까운 순으로 찾아보세요. 코스마다 거리, 예상 시간, 오르막, 높이 그래프를 보여 줍니다.",
  greeting: "오늘은 어느 오름을 달려 볼까요?",
  skipToMain: "본문 바로가기", // 키보드 사용자를 위한 첫 링크 (layout.tsx)
};

// 코스 상세의 ✓(완주) 버튼 글자. 눌러도 글자는 그대로, 겉(초록 바탕)만 바뀜
export const COURSE_MARKS = {
  ran: "완주",
  more: (n: number) => `더보기 (${n}개 더)`, // 내 코스 목록이 길 때 (앱 brand.dart 와 같음)
  less: "접기",
};

// 오른쪽 위 프로필 단추를 누르면 뜨는 말풍선 메뉴 (웹 ProfileDialogs · 앱 profile_widgets 같은 문구)
export const PROFILE_MENU = {
  title: "내 프로필 메뉴",
  guest: "비회원",
  member: "회원",
  signIn: "구글로 로그인",
  signOut: "로그아웃",
  signInHint: "로그인하면 코스 후기를 쓸 수 있어요",
  checking: "로그인 확인 중...",
  soon: "로그인(구글)은 준비 중이에요",
  edit: "프로필 수정",
  editHint: "그림 · 몸무게 · 페이스",
  dark: "다크 모드",
  mine: "내 코스",
  recommend: "내 맞춤 추천 코스",
  recommendHint: "먼저 프로필을 저장해 주세요",
  about: "기준 안내",
  aboutHint: "시간 · 칼로리 계산 기준",
  share: "친구에게 알려 주기",
  copied: "링크를 복사했어요",
  copyFailed: "복사하지 못했어요",
};

// 관리자 화면 (/admin)
export const ADMIN = {
  title: "관리자 화면",
  menu: "관리자 화면",
  menuHint: "사용자 정지 · 오름 고치기",
  intro: "지우는 대신 사용자는 정지하고 오름은 숨겨요. 둘 다 언제든 되돌릴 수 있어요.",
  loginHint: "관리자로 정한 구글 계정으로 로그인해 주세요.",
  notAdmin: "관리자만 쓸 수 있어요",
  notAdminHint: "관리자 이메일은 서버 설정(ADMIN_EMAILS)에서 정해요. 필요하면 개발자에게 이메일을 알려 주세요.",
};

// 상단 메뉴
export const NAV_ITEMS = [
  { href: "/", label: "코스 찾기" },
  { href: "/artrun", label: "아트런" },
  { href: "/chat", label: "코치" },
  { href: "/about", label: "기준 안내" },
] as const;

// 휴대폰 아래쪽 탭 줄 (앱 home_shell.dart 의 탭 줄과 같은 순서·같은 이름). 자주 쓰는 내 코스를 코스 찾기 바로 옆에
export const TAB_ITEMS = [
  { href: "/", label: "코스 찾기" },
  { href: "/mine", label: "내 코스" },
  { href: "/artrun", label: "아트런" },
  { href: "/chat", label: "코치" },
  { href: "/about", label: "기준 안내" },
] as const;

// 홈 화면에 설치(PWA)할 때 쓰는 이름과 인터넷이 끊겼을 때 문구
export const PWA = {
  shortName: "제주오름",
  offlineTitle: "인터넷이 연결되지 않았어요",
  offlineHint: "연결을 확인한 뒤 다시 시도해 주세요.",
  retry: "다시 시도",
};

// 러닝 코스 코치 챗봇 문구
export const COACH = {
  title: "러닝 코스 코치",
  intro: "달리고 싶은 조건을 말로 알려 주세요. 제주오름의 코스 중에서 골라 이유·예상 시간·출입 주의·팁과 함께 추천해요.",
  placeholder: "예) 초보인데 1시간 안쪽, 제주시 근처",
  examples: [
    "초보인데 1시간 안쪽, 제주시 근처, 오르막 적은 코스",
    "오늘 비 오는데 짧게 뛸 곳",
    "서귀포에서 10km 넘게 힘들게 뛰고 싶어",
  ],
  ruleBadge: "간단 추천",
  ruleHelp: "AI 를 쓸 수 없어 조건으로만 고른 답이에요.",
  // 본인 키 칸은 대부분 쓸 일이 없어 "고급" 으로 작게 (무료를 다 쓰면 크게 열림)
  keyAdvanced: "고급: 무료를 다 쓰면 내 Gemini 키로 계속 묻기",
  // 평소엔 위 글도 가리고 열쇠 단추만 (누르면 글이 나옴)
  keyButton: "내 Gemini 키 (고급)",
  keyHide: "고급 줄 가리기",
};

/** 코스 찾기 "내 위치" — 근처에 코스가 없을 때 안내 (앱 brand.dart MyLocationText 와 같음) */
export const MY_LOCATION = {
  noneNear: (km: number) => `내 위치 ${km}km 안에 코스가 없어요`,
  nearest: "가장 가까운 코스",
  directions: "출발점 길 안내",
};

/** 첫 화면 "오늘 달리기 좋은 코스" 카드 (서버 GET /courses/today) */
export const TODAY_PICK = {
  title: "오늘 달리기 좋은 코스",
};

/** 기준 안내 "자료 출처" 밑 게임 배너 (앱 brand.dart GameBanner 와 같은 문구).
 * 게임은 따로 만든 "제주를 찾아서"의 빌드 결과(dist)를 public/game 에 복사해 둔 것이라 같은 사이트 안 주소예요.
 * Next.js 는 폴더 주소(/game/)에 index.html 을 붙여 주지 않아서 파일 이름까지 적어요. */
// 안드로이드 앱 받기: 내비 길 안내까지 되는 Flutter 앱(app/)의 릴리스 빌드(arm64, 배포 서버 연결)를 public/download/ 에 둠. 프로필 메뉴에 버튼
export const APP_DOWNLOAD = {
  href: "/download/jeju-oreum.apk",
  fileName: "jeju-oreum.apk",
  label: "안드로이드 앱 받기",
  hint: "APK 파일 · 약 23MB",
  howTo: "받은 파일을 열고 설치를 눌러요. '출처를 알 수 없는 앱' 경고가 뜨면 이 출처를 허용해 주세요. 아이폰은 사파리 공유 → 홈 화면에 추가로 설치할 수 있어요.",
};

export const GAME_BANNER = {
  title: "제주를 찾아서",
  alt: "제주를 찾아서 — 제주도를 배경으로 한 보스전 게임 하러 가기 (새 탭에서 열려요)",
  url: "/game/index.html",
  cta: "플레이 하러 가기 ▶", // 배너 오른쪽 아래에서 숨 쉬듯 움직이는 칩
  wideImage: "/banner/jeju-game-wide.webp", // 4:1, 넓은 화면(PC)
  mobileImage: "/banner/jeju-game-mobile.webp", // 3:1, 휴대폰
};
