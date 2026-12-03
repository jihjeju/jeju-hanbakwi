// 서비스 이름과 문구를 한 곳에 모았습니다. 브랜드를 바꾸려면 여기만 고치세요.
export const BRAND = {
  name: "제주오름",
  tagline: "오름 둘레를 달리는 제주 러닝 코스",
  description: "제주 오름 주변의 러닝 코스를 거리·난이도·가까운 순으로 찾아보세요. 코스마다 거리, 예상 시간, 오르막, 높이 그래프를 보여 줍니다.",
  greeting: "오늘은 어느 오름을 달려 볼까요?",
};

// 코스 상세의 ✓(완주) 버튼 글자. 눌러도 글자는 그대로, 겉(초록 바탕)만 바뀜
export const COURSE_MARKS = {
  ran: "완주",
};

// 상단 메뉴
export const NAV_ITEMS = [
  { href: "/", label: "코스 찾기" },
  { href: "/artrun", label: "아트런" },
  { href: "/chat", label: "코치" },
  { href: "/about", label: "기준 안내" },
] as const;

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
};
