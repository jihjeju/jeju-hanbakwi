// 서버(api)를 부르는 곳은 이 파일 하나뿐입니다. 화면 파일에서 fetch 를 직접 쓰지 않습니다.
//
// 이 함수들은 Next 서버(서버 컴포넌트)에서 실행됩니다. 브라우저가 아니라 Next 서버가 api 를 부르므로
// api 의 CORS 허용 목록에 이 사이트 주소를 넣지 않아도 됩니다.

import { LIST_ACCESS, LIST_SIZE, type CourseFilters } from "./course";
import { buildQuery } from "./format";
import type {
  AdminOreum,
  AdminOreumInput,
  AdminUser,
  ArtRun,
  ChatReply,
  ChatTurn,
  ChatUsage,
  Course,
  CourseList,
  CourseSummary,
  CursorPage,
  Me,
  Nearby,
  OreumPoint,
  Review,
  ReviewInput,
  ReviewList,
  TodayCourses,
  Weather,
} from "./types";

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

async function getJson<T>(path: string, revalidateSeconds: number, timeoutMs = 10_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      // 코스 자료는 자주 바뀌지 않아 잠시 기억해 둡니다.
      next: { revalidate: revalidateSeconds },
      // 서버가 응답하지 않을 때 화면이 끝없이 기다리지 않게 합니다.
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ApiError(0, "서버에 연결하지 못했어요. api 서버가 켜져 있는지 확인해 주세요.");
  }
  if (!res.ok) {
    throw new ApiError(res.status, `서버가 요청을 처리하지 못했어요. (${res.status})`);
  }
  return (await res.json()) as T;
}

/** 출발점 근처 주차장·화장실·버스 정류장. 시설은 자주 바뀌지 않아 하루 동안 기억하고, 실패하면 null — 그 칸만 안내로 바꿈 */
export async function getNearby(lat: number, lng: number): Promise<Nearby | null> {
  try {
    return await getJson<Nearby>(`/nearby${buildQuery({ lat, lng })}`, 86_400, 8_000);
  } catch {
    return null;
  }
}

/** 오늘 달리기 날씨(코스 출발점). 날씨는 자주 바뀌어 10분만 기억하고, 실패하면 null — 코스 화면은 날씨 칸만 안내로 바꿈 */
export async function getWeather(lat: number, lng: number): Promise<Weather | null> {
  try {
    return await getJson<Weather>(`/weather${buildQuery({ lat, lng })}`, 600, 8_000);
  } catch {
    return null;
  }
}

/** 오늘 달리기 좋은 코스(기준 위치 날씨로 서버가 고른 3개). 날씨처럼 10분 기억, 실패하면 null — 첫 화면은 카드를 숨김 */
export async function getTodayCourses(lat: number, lng: number): Promise<TodayCourses | null> {
  try {
    return await getJson<TodayCourses>(`/courses/today${buildQuery({ lat, lng })}`, 600, 8_000);
  } catch {
    return null;
  }
}

/** 코스 목록 (거리 칩·난이도·정렬·기준 위치). 출입 금지 코스는 빼고 받습니다(LIST_ACCESS).
 *  cursor: "더 보기" 때 앞 응답의 next_cursor 를 그대로(처음엔 비움). 조건은 첫 묶음과 똑같이 보내야 이어집니다. */
export function getCourses(
  f: Partial<CourseFilters> & { oreum_id?: number; fav?: number[] },
  size = LIST_SIZE,
  cursor: string | null = null,
): Promise<CourseList> {
  const query = buildQuery({
    band: f.band,
    difficulty: f.difficulty,
    sort: f.sort,
    lat: f.lat,
    lng: f.lng,
    oreum_id: f.oreum_id,
    q: f.q,
    access: LIST_ACCESS.join(","),
    fav: f.fav?.length ? f.fav.join(",") : undefined, // 즐겨찾기 코스를 맨 위에 (정렬은 그대로)
    size,
    cursor,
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

/** 코스를 짧게 줄인 왕복 버전 (출발점에서 갔다가 같은 길로 돌아옴). 없는 코스 · 원래보다 길게 고른 km 면 null */
export async function getShortCourse(id: number, km: number): Promise<Course | null> {
  try {
    return await getJson<Course>(`/courses/${id}/short${buildQuery({ km })}`, 600);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 422)) return null;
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

/**
 * 오름 도장 지도의 점들(러닝 코스가 실제로 지나는 오름만, 이름순). 자주 바뀌지 않아 1시간 기억합니다.
 * 실패하면 오류를 던집니다 — 내 코스 화면은 도장 지도 칸에만 오류 안내를 보여 줍니다.
 */
export async function getOreumPoints(): Promise<OreumPoint[]> {
  const body = await getJson<{ items: OreumPoint[] }>("/oreums/points", 3600);
  return body.items;
}

/** 아트런: 미리 만든 시내 코스 중 아무 도형 ("아트런 만들기" — exclude 는 빼고). 부를 때마다 달라서 기억해 두지 않음(0) */
export function getArtrunRandom(exclude = ""): Promise<ArtRun> {
  return getJson<ArtRun>(`/artrun/random${buildQuery({ exclude })}`, 0);
}

/**
 * 아트런: 내 위치를 출발점으로 아무 도형을 그때 바로 그림 (서버가 길찾기를 몇 번 불러 몇 초 걸려서 45초까지 기다림).
 * 제주도 밖(422) · 길찾기 서버 문제(503)는 알아들을 수 있는 말로 바꿉니다.
 */
export async function getArtrunNear(lat: number, lng: number, exclude = ""): Promise<ArtRun> {
  try {
    return await getJson<ArtRun>(`/artrun/near${buildQuery({ lat, lng, exclude })}`, 0, 45_000);
  } catch (e) {
    if (e instanceof ApiError && e.status === 422) throw new ApiError(422, "내 위치가 제주도 안일 때만 만들 수 있어요.");
    if (e instanceof ApiError && e.status === 503) throw new ApiError(503, "길찾기 서버가 응답하지 않아요. 잠시 후 다시 눌러 주세요.");
    // 연결 실패와 너무 오래 걸림이 같은 오류(0)로 와서, 이 주소에서는 흔한 쪽(오래 걸림)으로 알려 줌
    if (e instanceof ApiError && e.status === 0) throw new ApiError(0, "길을 그리는 데 너무 오래 걸렸어요. 잠시 후 다시 눌러 주세요.");
    throw e;
  }
}

/** 챗봇 헤더: 기기 번호(필수) · 본인 키(있을 때만). 키는 이 요청에만 실어 보내고 어디에도 남기지 않습니다. */
function chatHeaders(who: { deviceId: string; ownKey?: string }): Record<string, string> {
  return { "X-Device-Id": who.deviceId, ...(who.ownKey ? { "X-Gemini-Key": who.ownKey } : {}) };
}

/** 서버 오류 글 { detail } 꺼내기 (모양이 다르면 기본 글) */
async function detailOf(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: unknown };
    return typeof body.detail === "string" ? body.detail : fallback;
  } catch {
    return fallback;
  }
}

/**
 * 러닝 코스 코치 챗봇: 질문과 최근 대화를 보내면 DB 코스 중에서 고른 추천 답을 받습니다.
 * 서버가 AI 에게 두 번 물어 길게는 40초 넘게 걸릴 수 있어 50초까지 기다립니다.
 * 402(무료를 다 씀) · 429(너무 자주) · 400(기기 번호·키 모양)은 서버 글을 그대로 보여 줍니다.
 */
export async function postChat(
  body: { message: string; history: ChatTurn[]; lat?: number; lng?: number },
  who: { deviceId: string; ownKey?: string },
): Promise<ChatReply> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...chatHeaders(who) },
      body: JSON.stringify(body),
      cache: "no-store", // 질문마다 답이 달라서 기억해 두지 않음
      signal: AbortSignal.timeout(50_000),
    });
  } catch {
    throw new ApiError(0, "서버에 연결하지 못했어요. 잠시 후 다시 보내 주세요.");
  }
  if (res.status === 422) throw new ApiError(422, "질문은 1~300자로 보내 주세요.");
  if ([400, 402, 429].includes(res.status)) throw new ApiError(res.status, await detailOf(res, "보낼 수 없어요."));
  if (!res.ok) throw new ApiError(res.status, `서버가 요청을 처리하지 못했어요. (${res.status})`);
  return (await res.json()) as ChatReply;
}

/** 이 기기의 남은 무료 횟수. 실패하면 null(화면은 횟수 줄만 숨김) */
export async function getChatUsage(deviceId: string): Promise<ChatUsage | null> {
  try {
    const res = await fetch(`${API_URL}/chat/usage`, {
      headers: chatHeaders({ deviceId }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? ((await res.json()) as ChatUsage) : null;
  } catch {
    return null;
  }
}

// ---------- 코스 별점 후기 ----------
// 로그인 토큰(구글 로그인 → Supabase 토큰)은 Authorization 헤더로 api 에 넘기고, 사용자 확인은 api 가 합니다.
function authHeaders(token?: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function reviewFetch(path: string, init: RequestInit, token?: string | null): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...authHeaders(token), ...(init.headers ?? {}) },
      cache: "no-store", // 후기는 쓰자마자 보여야 해서 기억해 두지 않음
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(0, "서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  if (res.status === 401) throw new ApiError(401, "로그인이 필요하거나 로그인 시간이 지났어요. 다시 로그인해 주세요.");
  // 403: 관리자가 이용 정지한 계정 — 서버 글("이용이 정지된 계정이라…")을 그대로 보여 줌
  if (res.status === 403) throw new ApiError(403, await detailOf(res, "후기를 쓸 수 없는 계정이에요."));
  if (res.status === 404) throw new ApiError(404, "코스를 찾을 수 없어요.");
  if (res.status === 422) throw new ApiError(422, await detailOf(res, "별점·글을 다시 확인해 주세요."));
  if (!res.ok) throw new ApiError(res.status, `서버가 요청을 처리하지 못했어요. (${res.status})`);
  return res;
}

/** 코스 후기 목록 (최근 순). 토큰이 있으면 mine 에 내 후기도 옴 */
export async function getReviews(courseId: number, token?: string | null, page = 1): Promise<ReviewList> {
  const res = await reviewFetch(`/courses/${courseId}/reviews${buildQuery({ page, size: 20 })}`, {}, token);
  return (await res.json()) as ReviewList;
}

/** 내 후기 쓰기·고치기 (한 코스에 하나) */
export async function putMyReview(courseId: number, input: ReviewInput, token: string): Promise<Review> {
  const res = await reviewFetch(`/courses/${courseId}/reviews/mine`, { method: "PUT", body: JSON.stringify(input) }, token);
  return (await res.json()) as Review;
}

/** 내 후기 지우기 */
export async function deleteMyReview(courseId: number, token: string): Promise<void> {
  await reviewFetch(`/courses/${courseId}/reviews/mine`, { method: "DELETE" }, token);
}

// ---------- 로그인한 사람 · 관리자 ----------
// 관리자인지는 서버가 토큰으로 확인합니다(ADMIN_EMAILS). 화면은 결과만 보여 줍니다.
async function authJson<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...authHeaders(token) },
      cache: "no-store", // 관리자가 고친 것이 바로 보여야 해서 기억해 두지 않음
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(0, "서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  if (res.status === 401) throw new ApiError(401, "로그인이 필요하거나 로그인 시간이 지났어요. 다시 로그인해 주세요.");
  // 403(관리자 아님) · 400 · 404 · 422(빈 이름 · 제주 밖 좌표 등)는 서버의 한국어 안내를 그대로 보여 줌
  if ([400, 403, 404, 422].includes(res.status)) throw new ApiError(res.status, await detailOf(res, "요청을 처리하지 못했어요."));
  if (!res.ok) throw new ApiError(res.status, `서버가 요청을 처리하지 못했어요. (${res.status})`);
  return (await res.json()) as T;
}

/** 로그인한 사람 (관리자인지 · 정지됐는지) */
export function getMe(token: string): Promise<Me> {
  return authJson<Me>("/me", token);
}

/** 관리자: 사용자 목록 (가입 순, 이메일 검색, 커서로 나눠 받기) */
export function getAdminUsers(token: string, q: string, cursor: string | null): Promise<CursorPage<AdminUser>> {
  return authJson(`/admin/users${buildQuery({ q: q || undefined, cursor: cursor ?? undefined, size: 20 })}`, token);
}

/** 관리자: 이용 정지 / 해제 */
export function patchAdminUser(token: string, id: string, suspended: boolean): Promise<AdminUser> {
  return authJson(`/admin/users/${encodeURIComponent(id)}`, token, { method: "PATCH", body: JSON.stringify({ suspended }) });
}

/** 관리자: 오름 목록 (번호 순, 숨긴 곳 포함 · hidden 으로 거르기, 커서로 나눠 받기) */
export function getAdminOreums(
  token: string,
  q: string,
  hidden: boolean | null,
  cursor: string | null,
): Promise<CursorPage<AdminOreum>> {
  const query = buildQuery({ q: q || undefined, hidden: hidden ?? undefined, cursor: cursor ?? undefined, size: 20 });
  return authJson(`/admin/oreums${query}`, token);
}

/** 관리자: 오름 추가 */
export function postAdminOreum(token: string, input: AdminOreumInput): Promise<AdminOreum> {
  return authJson("/admin/oreums", token, { method: "POST", body: JSON.stringify(input) });
}

/** 관리자: 오름 수정 · 숨김 · 다시 보이기 (보낸 칸만 고침) */
export function patchAdminOreum(token: string, id: number, input: AdminOreumInput): Promise<AdminOreum> {
  return authJson(`/admin/oreums/${id}`, token, { method: "PATCH", body: JSON.stringify(input) });
}
