"use client";

// 코스 찾기 "더 보기": 첫 묶음은 서버(app/page.tsx)가 그려 보내고, 다음 묶음부터 cursor 로 이어 붙입니다.
// 조건(listKey)이 바뀌면 서버가 새 첫 묶음을 보내므로, 붙여 둔 것과 cursor 를 버리고 그 묶음부터 다시 시작합니다.
import { useCallback, useRef, useState } from "react";
import { loadMoreCourses } from "@/app/actions";
import { type CourseFilters } from "@/lib/course";
import { appendPage, canLoadMore, type CursorState } from "@/lib/cursorList";
import type { CourseSummary } from "@/lib/types";

const courseId = (c: CourseSummary) => c.id;

export function useMoreCourses(listKey: string, first: CourseSummary[], firstCursor: string | null, filters: CourseFilters) {
  const [state, setState] = useState<CursorState<CourseSummary> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState({ key: "", text: "" });
  // 받는 중인지 ref 로도 기억: 빠르게 두 번 누르면 state 가 바뀌기 전에 두 번째 클릭이 들어오기 때문
  const busy = useRef(false);

  // 서버가 보낸 첫 묶음 = 시작점. 조건이 바뀌면(listKey 다름) 붙여 둔 것은 버리고 새 첫 묶음으로
  const initial: CursorState<CourseSummary> = { key: listKey, items: first, nextCursor: firstCursor, started: true };
  const view = state && state.key === listKey ? state : initial;

  const loadMore = useCallback(async () => {
    if (busy.current || view.nextCursor === null) return;
    busy.current = true;
    setLoading(true);
    const res = await loadMoreCourses(filters, view.nextCursor);
    busy.current = false;
    setLoading(false);
    if (res.error !== undefined) return setError({ key: listKey, text: res.error });
    setError({ key: "", text: "" });
    // 늦게 온 응답이면(그사이 조건이 바뀜) appendPage 가 key 를 보고 버림
    setState((s) => appendPage(s && s.key === listKey ? s : view, listKey, { items: res.data.items, next_cursor: res.data.next_cursor ?? null }, courseId, false));
  }, [filters, listKey, view]);

  return {
    courses: view.items,
    loading,
    error: error.key === listKey ? error.text : "",
    hasMore: canLoadMore(view, false),
    loadMore,
  };
}
