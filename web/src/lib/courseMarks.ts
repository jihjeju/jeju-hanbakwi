// 내 코스 표시: 즐겨찾기(♥)와 완주한 코스(✓). 이 브라우저에만 저장합니다(로그인 없음).
// 순수 함수만 둡니다(courseMarks.test.ts). 저장은 hooks/useCourseMarks.ts, 공유 글은 아래 shareData.
import { formatDistance, formatMinutes } from "./course";

export type CourseMarks = { fav: number[]; ran: number[] };

export const EMPTY_MARKS: CourseMarks = { fav: [], ran: [] };

/** 목록에 있으면 빼고, 없으면 맨 앞에 넣기 */
export function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
}

/** 저장해 둔 글(JSON)을 표시로 — 깨졌거나 이상한 값이면 빈 표시 */
export function parseMarks(raw: string | null): CourseMarks {
  if (!raw) return EMPTY_MARKS;
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof CourseMarks, unknown>>;
    const ids = (x: unknown) =>
      Array.isArray(x) ? [...new Set(x.filter((n): n is number => Number.isInteger(n) && n > 0))].slice(0, 200) : [];
    return { fav: ids(v?.fav), ran: ids(v?.ran) };
  } catch {
    return EMPTY_MARKS;
  }
}

/** "내 코스" 화면 주소: 즐겨찾기·완주한 코스 번호를 함께 넘김 (서버가 그 코스들만 보내 줌) */
export function myCoursesHref(m: CourseMarks): string {
  const ids = [...new Set([...m.fav, ...m.ran])];
  return ids.length ? `/mine?ids=${ids.join(",")}` : "/mine";
}

/** 주소의 ids=1,2,3 을 숫자 목록으로 (이상한 값은 버림) */
export function parseIds(text: string | undefined): number[] {
  return (text ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 200);
}

/** 공유할 글: 카카오톡 등 휴대폰 공유창이나 링크 복사에 씀 */
export function shareData(
  c: { id: number; name: string; distance_m: number; minutes: number; difficulty: string },
  origin: string,
): { title: string; text: string; url: string } {
  return {
    title: `${c.name} | 제주오름`,
    text: `${c.name} · ${formatDistance(c.distance_m)} · ${formatMinutes(c.minutes)} · ${c.difficulty}`,
    url: `${origin.replace(/\/+$/, "")}/courses/${c.id}`,
  };
}
