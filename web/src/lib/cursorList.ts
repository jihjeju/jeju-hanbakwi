// 커서로 나눠 받는 목록의 상태를 바꾸는 순수 함수들. 화면 없이 테스트합니다(cursorList.test.ts).
//
// 약속(docs/api.md): 처음엔 cursor 없이, 다음부터는 앞 응답의 next_cursor 를 뜻을 풀지 않고 그대로 보냄.
// next_cursor 가 null 이면 끝 → "더 보기"를 숨김. 검색어·필터가 바뀌면 목록과 cursor 를 버리고 처음부터.

import type { CursorPage } from "./types";

export type CursorState<T> = {
  key: string; // 검색어·필터를 한 줄로 적은 것. 바뀌면 처음부터 다시
  items: T[];
  nextCursor: string | null;
  started: boolean; // 첫 묶음을 받았는지 (받기 전엔 "결과 없음"을 보이지 않으려고)
};

export function emptyCursorState<T>(key: string): CursorState<T> {
  return { key, items: [], nextCursor: null, started: false };
}

/** 받은 묶음을 붙입니다. 그사이 검색어·필터가 바뀌었으면(key 다름) 늦게 온 응답이라 버립니다.
 *  같은 id 가 이미 있으면 다시 붙이지 않습니다("더 보기"를 빠르게 두 번 눌러도 겹치지 않게). */
export function appendPage<T>(
  state: CursorState<T>,
  key: string,
  page: CursorPage<T>,
  idOf: (item: T) => string | number,
  first: boolean,
): CursorState<T> {
  if (state.key !== key) return state;
  const base = first ? [] : state.items;
  const seen = new Set(base.map(idOf));
  const fresh = page.items.filter((item) => !seen.has(idOf(item)));
  return { key, items: [...base, ...fresh], nextCursor: page.next_cursor, started: true };
}

/** 한 줄만 바꿈(정지·숨김 뒤 서버가 돌려준 줄로). 목록 자리는 그대로 */
export function replaceItem<T>(state: CursorState<T>, item: T, idOf: (item: T) => string | number): CursorState<T> {
  return { ...state, items: state.items.map((old) => (idOf(old) === idOf(item) ? item : old)) };
}

/** "더 보기"를 보일지: 다음 cursor 가 있고, 지금 받는 중이 아닐 때 */
export function canLoadMore(state: CursorState<unknown>, loading: boolean): boolean {
  return state.started && state.nextCursor !== null && !loading;
}
