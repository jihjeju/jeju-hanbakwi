// 최근 검색어: 새로 찾은 말을 맨 앞에, 같은 말은 한 번만, 최대 HISTORY_MAX 개.
// 순수 함수만 둡니다(searchHistory.test.ts). 브라우저에 저장하는 일은 hooks/useSearchHistory.ts 가 합니다.
import { cleanSearch } from "./course";

export const HISTORY_MAX = 5;

/** 검색어 하나를 기록에 더함 (빈 글은 무시, 이미 있으면 맨 앞으로 옮김) */
export function addSearch(history: string[], text: string): string[] {
  const q = cleanSearch(text);
  if (!q) return history;
  return [q, ...history.filter((h) => h !== q)].slice(0, HISTORY_MAX);
}

/** 기록에서 하나 지우기 */
export function removeSearch(history: string[], text: string): string[] {
  return history.filter((h) => h !== text);
}

/** 저장해 둔 글(JSON)을 기록으로 — 깨졌거나 이상한 값이면 빈 기록 */
export function parseHistory(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value
      .filter((v): v is string => typeof v === "string")
      .map((v) => cleanSearch(v))
      .filter(Boolean)
      .slice(0, HISTORY_MAX);
  } catch {
    return [];
  }
}

/**
 * 검색 칸에 보여 줄 글: 코스 찾기 화면("/")은 주소의 검색어 그대로,
 * 다른 화면(코스 상세·기준 안내)은 마지막으로 찾은 말을 남겨 둠 — 검색 결과에서 코스를 열어도 칸이 비지 않게.
 */
export function searchBoxText(pathname: string, urlQuery: string, lastSearch: string): string {
  return pathname === "/" ? cleanSearch(urlQuery) : cleanSearch(urlQuery) || lastSearch;
}
