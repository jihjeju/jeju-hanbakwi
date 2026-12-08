// 코스 상세 "짧게 달리기" 계산 (앱 short_course_picker.dart 와 같은 규칙).
// 원래 코스 / 줄인 왕복 버전들을 거리 짧은 순으로 늘어놓고, 주소의 ?km= 를 고른 버전으로 읽음.
import { formatDistance } from "./course";
import type { Course } from "./types";

/** 고를 수 있는 줄 하나. km 가 null 이면 원래 코스 */
export type ShortItem = { km: number | null; distance_m: number; difficulty: string; ascent_m: number };

/** 줄인 코스 꼬리표: 3 → "3km 왕복" */
export const shortLabel = (km: number) => `${km}km 왕복`;

/** 원래 코스 + 줄인 버전들, 거리 짧은 순 (원래 코스가 가장 길어 맨 아래). 줄일 버전이 없으면 빈 목록 */
export function shortItems(course: Pick<Course, "distance_m" | "difficulty" | "ascent_m" | "short_options">): ShortItem[] {
  const options = course.short_options ?? [];
  if (options.length === 0) return [];
  return [
    { km: null, distance_m: course.distance_m, difficulty: course.difficulty, ascent_m: course.ascent_m },
    ...options.map((o) => ({ km: o.km, distance_m: o.distance_m, difficulty: o.difficulty, ascent_m: o.ascent_m })),
  ].sort((a, b) => a.distance_m - b.distance_m);
}

/** 접힌 한 줄 글: "원래 7.5km · 보통 · 오르막 258m" / "2.0km · 쉬움 · 오르막 19m" */
export function shortItemText(item: ShortItem): string {
  return `${item.km === null ? "원래 " : ""}${formatDistance(item.distance_m)} · ${item.difficulty} · 오르막 ${item.ascent_m}m`;
}

/** 주소의 ?km= 값 → 후보에 있는 km 만 (없거나 이상하면 null = 원래 코스) */
export function pickedKm(raw: string | string[] | undefined, course: Pick<Course, "short_options">): number | null {
  const text = Array.isArray(raw) ? raw[0] : raw;
  if (!text || !/^\d+$/.test(text)) return null;
  const km = Number(text);
  return (course.short_options ?? []).some((o) => o.km === km) ? km : null;
}

/** 고르면 갈 주소: 원래 코스는 ?km 없이 */
export const shortHref = (id: number, km: number | null) => (km === null ? `/courses/${id}` : `/courses/${id}?km=${km}`);
