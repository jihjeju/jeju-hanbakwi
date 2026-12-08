// docs/api.md 의 "자료 모양"을 그대로 옮긴 타입입니다.

export type Difficulty = "쉬움" | "보통" | "어려움";

/** 지금 달려도 되는지 — 근거가 있을 때만 "확인 안 됨" 이 아닌 값 (앞의 것일수록 조심) */
export type Access = "출입 금지" | "사유지 주의" | "일부 통제" | "확인됨" | "확인 안 됨";

/** 출입 상태를 그렇게 정한 근거 하나 */
export type AccessNote = { text: string; source: string; checked: string }; // source: 출처 주소 또는 "OpenStreetMap", checked: YYYY-MM-DD

/** 코스가 지나는 오름 하나 (코스 모양 그림에 ▲ 로 표시) */
export type ViaOreum = { name: string; lat: number; lng: number };

/** 오름 도장 지도의 점 하나 — 러닝 코스가 지나는 오름 (GET /oreums/points) */
export type OreumPoint = { id: number; name: string; lat: number; lng: number };

/** 러닝 코스 (목록용 — 길·높이 자료 없음) */
export type CourseSummary = {
  id: number;
  kind: "loop" | "link"; // 오름 둘레 한 바퀴 · 가까운 오름 잇기
  name: string;
  oreum_id: number;
  via: string[]; // 지나는 오름 이름들
  distance_m: number;
  ascent_m: number; // 오르막 합계
  max_grade: number; // 가장 가파른 곳 경사(%)
  difficulty: Difficulty;
  minutes: number; // 예상 시간(분)
  kcal: number; // 65kg 기준
  start_lat: number; // 출발점 = 도착점
  start_lng: number;
  away_m: number | null; // 내 위치에서 출발점까지 (위치를 줬을 때만)
  no: number; // 고유 번호: 제주시청에서 가까운 순 1번부터 (거르기·정렬과 상관없이 늘 같음 — 카드·지도 번호)
  via_oreums: ViaOreum[]; // 지나는 오름의 이름·꼭대기 위치
  shape: [number, number][]; // 그 코스의 실제 길을 48점 안팎으로 줄인 것 [경도, 위도] — 코스 모양 그림
  access: Access; // 출입 상태
  access_notes: AccessNote[]; // 그렇게 정한 근거
  image_url: string | null; // 중심 오름 사진 — 서버는 보내지만 화면에서는 쓰지 않음(모든 코스를 코스 그림으로)
  image_credit: string | null; // 저작자 · 라이선스 — 사진과 함께 꼭 보여 줌
  image_source_url: string | null; // 사진 원본 설명 쪽 주소
  rating_avg?: number | null; // 후기 별점 평균 (후기 없으면 null, 옛 서버면 없음)
  review_count?: number; // 후기 수
};

/** 코스 한 곳 — 길과 높이까지 */
export type Course = CourseSummary & {
  path: [number, number][]; // [경도, 위도]
  profile: [number, number][]; // [출발부터 거리 m, 높이 m]
  short_km?: number | null; // 짧게 줄인 코스(왕복)면 그 km, 원래 코스면 null (옛 서버면 없음)
  short_options?: ShortOption[]; // 짧게 줄여 달릴 수 있는 버전들 (원래 코스에만)
};

/** 코스를 짧게 줄인 왕복 버전 하나 (숫자만 — 길은 GET /courses/{id}/short?km= 로) */
export type ShortOption = {
  km: number;
  distance_m: number;
  ascent_m: number;
  max_grade: number;
  difficulty: Difficulty;
  minutes: number;
  kcal: number;
};

export type CourseList = {
  items: CourseSummary[];
  total: number;
  next_cursor?: string | null; // "더 보기" 때 그대로 cursor 로 보냄(뜻은 풀지 않음). 끝이면 null
  source: string; // 출처 표시 글 (화면에 꼭 보여 줌)
};

// 아트런 (제주 도형 GPS 아트 코스) — docs/api.md "아트런"
export type ArtShape = { key: string; name: string; words: string[]; outline: [number, number][] }; // outline: 0~1, y 는 위쪽이 큼
export type ArtZone = { key: string; name: string; lat: number; lng: number };
export type ArtCandidate = {
  rank: number;
  score: number; // 완성도 %
  distance_m: number;
  big_road_pct: number | null; // 큰 차도 위를 달리는 비율 % (내 위치 아트런에서 자료 범위 밖이면 null)
  minutes: number;
  kcal: number;
  start_lat: number;
  start_lng: number;
  path: [number, number][]; // 실제 달릴 길 [경도, 위도]
  target: [number, number][]; // 원래 도형을 그 자리에 놓은 선
};
export type ArtRun = { shape: ArtShape; zone: ArtZone; candidates: ArtCandidate[]; source: string };
export type ArtShapes = { shapes: ArtShape[]; zones: ArtZone[] };

// 러닝 코스 코치 챗봇 — docs/api.md "POST /chat"
export type ChatTurn = { role: "user" | "bot"; text: string };
export type ChatConditions = {
  band: string; // "" · 0-3 · 3-5 · 5-10 · 10-
  difficulty: string;
  area: string; // "" · 제주시 · 서귀포시 · 동부 · 서부
  max_minutes: number | null;
  keyword: string; // 오름 이름 일부
};
export type ChatCourse = CourseSummary & { reason: string };
export type ChatReply = {
  mode: "ai" | "rule";
  answer: string;
  conditions: ChatConditions;
  courses: ChatCourse[];
  usage?: { free_total: number; free_left: number; own_key: boolean }; // 옛 서버는 없음
  notice?: string;
};
export type ChatUsage = { free_total: number; free_left: number; ai: "ai" | "rule" };

/** 코스 별점 후기 (docs/api.md "코스 별점 후기") */
export type Review = {
  id: number;
  course_id: number;
  nickname: string;
  rating: number; // 0~5, 0.5 단위
  body: string;
  created_at: string;
  updated_at: string;
  mine: boolean; // 로그인한 내 후기인지
};
export type ReviewList = {
  items: Review[];
  total: number;
  rating_avg: number | null;
  review_count: number;
  mine: Review | null;
};
export type ReviewInput = { rating: number; body: string; nickname: string };

/** 오늘 달리기 날씨 (GET /weather) — 코스 출발점의 지금과 앞으로 6시간 */
export type WeatherIcon = "sun" | "cloud" | "rain" | "snow" | "fog" | "storm";
export type WeatherNow = {
  time: string; // 2026-12-03T15:00 (제주 시각)
  label: string;
  icon: WeatherIcon;
  temp: number | null; // °C
  feels: number | null; // 체감 °C
  wind_ms: number | null;
  gust_ms: number | null;
  rain_prob: number | null; // %
};
export type WeatherHour = Pick<WeatherNow, "time" | "label" | "icon" | "temp" | "wind_ms" | "rain_prob">;
export type RunLevel = "good" | "caution" | "bad"; // 달리기 좋음 · 조심 · 오늘은 쉬기 권함
export type SunTimes = { sunrise: string; sunset: string }; // 2026-12-03T17:24 (제주 시각)
export type Weather = {
  now: WeatherNow;
  hours: WeatherHour[];
  level: RunLevel;
  advice: string;
  sun?: SunTimes | null; // 오늘 일출·일몰 (모르면 null)
  source: string;
};

/** 첫 화면 "오늘 달리기 좋은 코스" (GET /courses/today) — 기준 위치 날씨로 서버가 고른 3개 */
export type TodayCourses = { level: RunLevel; reason: string; now: WeatherNow; items: CourseSummary[]; source: string };

/** 출발점 근처 편의시설 (GET /nearby) — 1km 안 주차장·화장실·버스 정류장, 가까운 순 */
export type NearbyKind = "parking" | "toilet" | "bus_stop";
export type NearbyPlace = { kind: NearbyKind; name: string; lat: number; lng: number; distance_m: number };
export type Nearby = { items: NearbyPlace[]; radius_m: number; source: string };

/** 커서로 나눠 받는 목록 — next_cursor 는 뜻을 풀지 않고 그대로 다음 요청의 cursor 로 보냄. null 이면 끝 */
export type CursorPage<T> = { items: T[]; next_cursor: string | null };

/** 로그인한 사람 (GET /me). is_admin 은 메뉴를 보일지만 정함 — 막는 일은 서버가 함 */
export type Me = { id: string; email: string | null; is_admin: boolean; suspended: boolean };

/** 관리자 화면 (docs/api.md "관리자 주소") */
export type AdminUser = { id: string; email: string | null; suspended: boolean; created_at: string; review_count: number };
export type OreumKind = "peak" | "volcano" | "hill";
export type AdminOreum = {
  id: number;
  osm_id: string;
  name: string;
  name_en: string | null;
  lat: number;
  lng: number;
  ele: number | null;
  kind: OreumKind;
  image_url: string | null;
  image_credit: string | null;
  image_source_url: string | null;
  hidden: boolean;
  source: string; // osm · admin
};
/** 오름 추가·수정 요청. 수정은 보낸 칸만 고치고, null 은 그 칸을 지움 */
export type AdminOreumInput = Partial<Omit<AdminOreum, "id" | "osm_id" | "source">>;
