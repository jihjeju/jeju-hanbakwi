// 내 코스 표시: 즐겨찾기(♥)와 완주한 코스(✓). 이 브라우저에만 저장합니다(로그인 없음).
// 순수 함수만 둡니다(courseMarks.test.ts). 저장은 hooks/useCourseMarks.ts, 공유 글은 아래 shareData.
import { BRAND } from "./brand";
import { formatDistance, formatMinutes } from "./course";

export type CourseMarks = { fav: number[]; ran: number[] };

export const EMPTY_MARKS: CourseMarks = { fav: [], ran: [] };

/** 내 코스 목록은 처음에 이만큼만 (길어지면 배지·도장이 한참 아래로 밀려서). 앱 course_marks.dart 와 같은 값 */
export const LIST_PREVIEW = 5;

/** 목록 앞쪽 [limit]개만, 펼쳤으면 전부. hidden = 접혀 있는 개수(펼쳤으면 0) */
export function previewList<T>(items: T[], open: boolean, limit = LIST_PREVIEW): { shown: T[]; hidden: number } {
  if (open || items.length <= limit) return { shown: items, hidden: 0 };
  return { shown: items.slice(0, limit), hidden: items.length - limit };
}

/** 목록에 있으면 빼고, 없으면 맨 앞에 넣기 */
export function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
}

/** 이 코스를 완주했나 — 상세의 ✓ 버튼과 첫 화면 지도의 왕관이 같은 답을 쓰도록 한 곳에 */
export function hasRun(marks: CourseMarks, id: number): boolean {
  return marks.ran.includes(id);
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

/** 즐겨찾기 번호를 Next 서버에도 알려 주는 쿠키. 첫 화면(서버 컴포넌트)이 이것을 읽어
 *  서버 /courses?fav= 로 넘기면, 즐겨찾기 코스가 고른 정렬을 지킨 채 맨 위에 옵니다. */
export const FAV_COOKIE = "jeju-oreum-fav";

/** 쿠키에 넣을 글: 번호를 작은 순으로 점(.)으로 이음 (쉼표는 쿠키 값에 쓰지 않는 것이 안전) */
export function favCookieValue(fav: number[]): string {
  return [...new Set(fav)].sort((a, b) => a - b).join(".");
}

/** 쿠키 글 → 번호 목록 (이상한 값은 버림) */
export function parseFavCookie(text: string | undefined): number[] {
  return parseIds((text ?? "").replaceAll(".", ","));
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

/** 서비스 자체를 알릴 글 (프로필 메뉴의 "친구에게 알려 주기") */
export function siteShareData(origin: string): { title: string; text: string; url: string } {
  return {
    title: BRAND.name,
    text: `${BRAND.name} · ${BRAND.tagline}`,
    url: `${origin.replace(/\/+$/, "")}/`,
  };
}
