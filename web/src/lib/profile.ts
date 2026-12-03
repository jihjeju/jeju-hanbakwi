// 내 정보(개인 맞춤): 몸무게·평소 페이스로 예상 시간과 칼로리를 다시 계산하고, 러닝 수준·선호 거리로 코스를 추천합니다.
// 로그인 없이 이 브라우저에만 저장합니다(hooks/useProfile.ts). 순수 함수만 둡니다(profile.test.ts).
import { buildQuery } from "./format";

// 기본값은 서버 계산과 같음(api/services/course_math.py: 1km 6분 30초 + 오르막 20m 마다 1분, 65kg × km × 1.036).

export type Gender = "none" | "female" | "male";
export type Level = "beginner" | "intermediate" | "advanced";
export type Band = "" | "0-3" | "3-5" | "5-10" | "10-";

/** 프로필 그림: 직접 그린 제주 일러스트 11개 중 하나 (고르기 칸은 여기에 "기본" 사람 모양을 더해 12칸 = 6개씩 2줄) (그림은 components/JejuAvatar.tsx, 앱 profile.dart 와 같은 이름) */
export const AVATARS = [
  { id: "dolharubang", label: "돌하르방" },
  { id: "hallabong", label: "한라봉" },
  { id: "tangerine", label: "감귤" },
  { id: "haenyeo", label: "해녀" },
  { id: "pony", label: "조랑말" },
  { id: "camellia", label: "동백꽃" },
  { id: "hallasan", label: "한라산" },
  { id: "seongsan", label: "성산일출봉" },
  { id: "canola", label: "유채꽃" },
  { id: "dolphin", label: "남방큰돌고래" },
  { id: "blackpig", label: "흑돼지" },
] as const;
export type AvatarId = (typeof AVATARS)[number]["id"];

export type Profile = {
  gender: Gender; // 선택 (계산에는 쓰지 않음)
  age: number | null; // 선택 (계산에는 쓰지 않음)
  weightKg: number; // 칼로리 계산
  paceSec: number; // 평소 1km 에 걸리는 초 — 예상 시간 계산
  level: Level; // 러닝 수준 — 추천 난이도
  band: Band; // 선호 거리 — 추천 거리 칩
  avatar: AvatarId | null; // 프로필 그림 (고르기 전에는 사람 모양)
};

export const DEFAULT_PROFILE: Profile = { gender: "none", age: null, weightKg: 65, paceSec: 390, level: "intermediate", band: "", avatar: null };

const BASE_PACE_SEC = 390; // 서버 기본 페이스 6'30"
const CLIMB_M_PER_MIN = 20;
const KCAL_PER_KG_KM = 1.036;

export const LEVELS: { value: Level; label: string; hint: string }[] = [
  { value: "beginner", label: "입문", hint: "쉬움 코스 추천" },
  { value: "intermediate", label: "중급", hint: "보통 코스 추천" },
  { value: "advanced", label: "상급", hint: "어려움 코스 추천" },
];

export const BANDS: { value: Band; label: string }[] = [
  { value: "", label: "상관없음" },
  { value: "0-3", label: "~3km" },
  { value: "3-5", label: "3~5km" },
  { value: "5-10", label: "5~10km" },
  { value: "10-", label: "10km~" },
];

const clampNum = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;

/** 저장한 글(JSON)을 내 정보로 — 없거나 이상한 값은 기본값 */
export function parseProfile(raw: string | null): Profile {
  if (!raw) return DEFAULT_PROFILE;
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof Profile, unknown>>;
    return {
      gender: v.gender === "female" || v.gender === "male" ? v.gender : "none",
      age: clampNum(v.age, 10, 90),
      weightKg: clampNum(v.weightKg, 30, 150) ?? DEFAULT_PROFILE.weightKg,
      paceSec: clampNum(v.paceSec, 180, 720) ?? DEFAULT_PROFILE.paceSec,
      level: v.level === "beginner" || v.level === "advanced" ? v.level : "intermediate",
      band: BANDS.some((b) => b.value === v.band) ? (v.band as Band) : "",
      avatar: AVATARS.some((a) => a.id === v.avatar) ? (v.avatar as AvatarId) : null,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

/** 내 페이스로 예상 시간(분): 거리 × 페이스 + 오르막 덤(내 페이스가 느리면 덤도 그만큼 길게) */
export function personalMinutes(distanceM: number, ascentM: number, p: Profile): number {
  const scale = p.paceSec / BASE_PACE_SEC;
  return Math.round((distanceM / 1000) * (p.paceSec / 60) + (ascentM / CLIMB_M_PER_MIN) * scale);
}

/** 내 몸무게로 칼로리: 몸무게 × 거리(km) × 1.036 */
export function personalKcal(distanceM: number, p: Profile): number {
  return Math.round(p.weightKg * (distanceM / 1000) * KCAL_PER_KG_KM);
}

/** 6'30" 처럼 페이스 글 */
export function formatPace(sec: number): string {
  return `${Math.floor(sec / 60)}'${String(Math.round(sec % 60)).padStart(2, "0")}"`;
}

/** "6:30", "6'30", "6분 30초", "6" 같은 글을 초로 (모르면 null) */
export function parsePace(text: string): number | null {
  const m = text.trim().match(/^(\d{1,2})(?:\s*[:'분]\s*(\d{1,2}))?\s*(?:초|")?$/);
  if (!m) return null;
  const sec = Number(m[1]) * 60 + Number(m[2] ?? 0);
  return Number(m[2] ?? 0) < 60 && sec >= 180 && sec <= 720 ? sec : null;
}

/** 메뉴 머리의 한 줄 요약: "65kg · 6'30\"/km · 중급" */
export function profileSummary(p: Profile): string {
  return `${p.weightKg}kg · ${formatPace(p.paceSec)}/km · ${LEVELS.find((l) => l.value === p.level)?.label ?? ""}`;
}

/** 내 맞춤 추천 코스 주소: 첫 화면에 선호 거리 + 수준에 맞는 난이도를 건 주소 */
export function recommendedHref(p: Profile): string {
  const { band, difficulty } = recommendedFilters(p);
  return `/${buildQuery({ band, difficulty })}`;
}

/** 내 맞춤 추천 조건: 선호 거리 + 러닝 수준에 맞는 난이도 */
export function recommendedFilters(p: Profile): { band: Band; difficulty: string } {
  const difficulty = p.level === "beginner" ? "쉬움" : p.level === "advanced" ? "어려움" : "보통";
  return { band: p.band, difficulty };
}
