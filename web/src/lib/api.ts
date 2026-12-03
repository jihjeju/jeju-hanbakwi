// 서버(api)를 부르는 곳은 이 파일 하나뿐입니다. 화면 파일에서 fetch 를 직접 쓰지 않습니다.
//
// 이 함수들은 Next 서버(서버 컴포넌트)에서 실행됩니다. 브라우저가 아니라 Next 서버가 api 를 부르므로
// api 의 CORS 허용 목록에 이 사이트 주소를 넣지 않아도 됩니다.

import { LIST_ACCESS, LIST_SIZE, type CourseFilters } from "./course";
import { buildQuery } from "./format";
import type { ArtRun, ArtShapes, Course, CourseList, CourseSummary } from "./types";

// .env.local 에서 바꿉니다. 비어 있으면 내 컴퓨터의 서버를 부릅니다.
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function getJson<T>(path: string, revalidateSeconds: number): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      // 코스 자료는 자주 바뀌지 않아 잠시 기억해 둡니다.
      next: { revalidate: revalidateSeconds },
      // 서버가 응답하지 않을 때 화면이 끝없이 기다리지 않게 합니다.
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(0, "서버에 연결하지 못했어요. api 서버가 켜져 있는지 확인해 주세요.");
  }
  if (!res.ok) {
    throw new ApiError(res.status, `서버가 요청을 처리하지 못했어요. (${res.status})`);
  }
  return (await res.json()) as T;
}

/** 코스 목록 (거리 칩·난이도·정렬·기준 위치). 출입 금지 코스는 빼고 받습니다(LIST_ACCESS). */
export function getCourses(f: Partial<CourseFilters> & { oreum_id?: number }, size = LIST_SIZE): Promise<CourseList> {
  const query = buildQuery({
    band: f.band,
    difficulty: f.difficulty,
    sort: f.sort,
    lat: f.lat,
    lng: f.lng,
    oreum_id: f.oreum_id,
    q: f.q,
    access: LIST_ACCESS.join(","),
    size,
  });
  return getJson<CourseList>(`/courses${query}`, 600);
}

/** 내 코스: 이 번호(id)들의 코스만 (즐겨찾기·완주한 코스). 서버 /courses?ids= */
export async function getCoursesByIds(ids: number[]): Promise<CourseSummary[]> {
  if (!ids.length) return [];
  const body = await getJson<CourseList>(`/courses${buildQuery({ ids: ids.join(","), size: Math.min(ids.length, 200) })}`, 600);
  return body.items;
}

/** 코스 한 곳. 없는 코스면 null, 그 밖의 문제는 ApiError 를 던집니다. */
export async function getCourse(id: number): Promise<Course | null> {
  try {
    return await getJson<Course>(`/courses/${id}`, 600);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/**
 * 러닝 코스가 지나는 오름 이름들(이름순). 위쪽 줄 검색 칸의 추천 목록에 씁니다.
 * 서버가 꺼져 있어도 화면이 멈추지 않게, 실패하면 빈 목록(추천 없이 검색만)을 돌려줍니다.
 */
export async function getOreumNames(): Promise<string[]> {
  try {
    const body = await getJson<{ items: { name: string }[] }>("/oreums?has_course=true", 3600);
    return body.items.map((o) => o.name);
  } catch {
    return [];
  }
}

/** 아트런 도형·구역 목록 */
export function getArtShapes(): Promise<ArtShapes> {
  return getJson<ArtShapes>("/artrun/shapes", 3600);
}

/**
 * 아트런 후보 3개. 도형(shape)이나 단어(word)가 있으면 그것, 없으면 아무 도형("코스 생성하기" — exclude 는 빼고).
 * 맞는 도형이 없는 단어는 서버가 404 와 안내 글을 돌려주므로 그 글을 그대로 ApiError 로 넘깁니다.
 */
export async function getArtrun(p: { shape?: string; word?: string; zone?: string; exclude?: string }): Promise<ArtRun> {
  const random = !p.shape && !p.word;
  const query = buildQuery(random ? { zone: p.zone, exclude: p.exclude } : { shape: p.shape, word: p.word, zone: p.zone });
  try {
    // 아무 도형 고르기는 부를 때마다 달라야 하니 기억해 두지 않음(0)
    return await getJson<ArtRun>(`${random ? "/artrun/random" : "/artrun"}${query}`, random ? 0 : 3600);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      throw new ApiError(404, random ? "만들 수 있는 아트런 코스가 없어요." : `'${p.word ?? p.shape}' 에 맞는 도형이 없어요.`);
    }
    throw e;
  }
}
