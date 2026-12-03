// 서비스 이름과 문구를 한 곳에 모았습니다. 브랜드를 바꾸려면 여기만 고치세요.
export const BRAND = {
  name: "제주오름",
  tagline: "오름 둘레를 달리는 제주 러닝 코스",
  description: "제주 오름 주변의 러닝 코스를 거리·난이도·가까운 순으로 찾아보세요. 코스마다 거리, 예상 시간, 오르막, 높이 그래프를 보여 줍니다.",
  greeting: "오늘은 어느 오름을 달려 볼까요?",
};

// 상단 메뉴
export const NAV_ITEMS = [
  { href: "/", label: "코스 찾기" },
  { href: "/artrun", label: "아트런" },
  { href: "/about", label: "기준 안내" },
] as const;
