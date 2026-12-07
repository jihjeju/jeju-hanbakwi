"use client";

// 커서로 나눠 받는 목록: 처음 받기 · "더 보기" · 한 줄 바꾸기. 상태 계산은 lib/cursorList.ts 의 순수 함수가 합니다.
// key(검색어·필터를 한 줄로 적은 것)가 바뀌면 목록과 cursor 를 버리고 처음부터 받습니다.
// idOf 는 화면이 그릴 때마다 새로 만들지 않도록 파일 맨 위에 둔 함수를 넘겨 주세요.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Result } from "@/app/courses/[id]/actions";
import { appendPage, canLoadMore, emptyCursorState, replaceItem, type CursorState } from "@/lib/cursorList";
import type { CursorPage } from "@/lib/types";

export function useCursorList<T>(
  key: string,
  load: (cursor: string | null) => Promise<Result<CursorPage<T>>>,
  idOf: (item: T) => string | number,
) {
  const [state, setState] = useState<CursorState<T>>(() => emptyCursorState<T>(key));
  const [more, setMore] = useState(false); // "더 보기"로 받는 중
  const [failed, setFailed] = useState({ key: "", error: "" });
  // 받는 중인지 ref 로도 기억: 빠르게 두 번 누르면 state 가 바뀌기 전에 두 번째 클릭이 들어오기 때문
  const busy = useRef(false);
  const currentKey = useRef(key);

  // 검색어·필터가 바뀐 직후에는 옛 목록을 보이지 않음(그리는 순간 바로 빈 목록으로)
  const view = state.key === key ? state : emptyCursorState<T>(key);
  const error = failed.key === key ? failed.error : "";

  const receive = useCallback(
    (k: string, res: Result<CursorPage<T>>, first: boolean) => {
      if (currentKey.current !== k) return; // 그사이 검색어가 바뀜 → 늦게 온 응답은 버림
      busy.current = false;
      setMore(false);
      if (res.error !== undefined) return setFailed({ key: k, error: res.error });
      setFailed({ key: "", error: "" });
      setState((s) => appendPage(s.key === k ? s : emptyCursorState<T>(k), k, res.data, idOf, first));
    },
    [idOf],
  );

  // 처음과 검색어·필터가 바뀔 때: 버리고 처음부터(cursor 없이)
  useEffect(() => {
    currentKey.current = key;
    busy.current = true;
    void load(null).then((res) => receive(key, res, true));
  }, [key, load, receive]);

  const fetchMore = useCallback(
    (cursor: string | null, first: boolean) => {
      if (busy.current) return;
      busy.current = true;
      setMore(true);
      setFailed({ key: "", error: "" });
      void load(cursor).then((res) => receive(key, res, first));
    },
    [key, load, receive],
  );

  const loading = more || (!view.started && !error);
  return {
    items: view.items,
    started: view.started,
    loading,
    error,
    hasMore: canLoadMore(view, loading),
    loadMore: () => view.nextCursor !== null && fetchMore(view.nextCursor, false),
    /** 오류 뒤 "다시 시도": 받은 것이 있으면 이어서, 없으면 처음부터 */
    retry: () => (view.started && view.nextCursor !== null ? fetchMore(view.nextCursor, false) : fetchMore(null, true)),
    replace: (item: T) => setState((s) => replaceItem(s, item, idOf)),
    reload: () => fetchMore(null, true),
  };
}
