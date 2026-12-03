"use client";

// 코스 후기 상태: 불러오기(로그인하면 내 후기도) · 쓰기·고치기 · 지우기. 서버 호출은 서버 액션(app/courses/[id]/actions.ts)이 합니다.
import { useCallback, useEffect, useState } from "react";
import { loadReviews, removeReview, saveReview } from "@/app/courses/[id]/actions";
import { reviewProblem } from "@/lib/review";
import type { ReviewInput, ReviewList } from "@/lib/types";

export function useReviews(courseId: number, token: string | null) {
  const [list, setList] = useState<ReviewList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    const res = await loadReviews(courseId, token);
    setLoading(false);
    if (res.error !== undefined) {
      setError(res.error);
      return;
    }
    setError("");
    setList(res.data);
  }, [courseId, token]);

  // 처음과 로그인·로그아웃할 때 다시 받음(내 후기 mine 이 달라져서)
  useEffect(() => {
    let alive = true;
    void loadReviews(courseId, token).then((res) => {
      if (!alive) return;
      setLoading(false);
      if (res.error !== undefined) setError(res.error);
      else {
        setError("");
        setList(res.data);
      }
    });
    return () => {
      alive = false;
    };
  }, [courseId, token]);

  /** 보내기. 성공하면 true */
  const save = useCallback(
    async (input: ReviewInput): Promise<boolean> => {
      const problem = reviewProblem(input);
      if (problem || !token) {
        setSaveError(problem || "로그인이 필요해요.");
        return false;
      }
      setSaving(true);
      const res = await saveReview(courseId, input, token);
      setSaving(false);
      if (res.error !== undefined) {
        setSaveError(res.error);
        return false;
      }
      setSaveError("");
      await reload();
      return true;
    },
    [courseId, token, reload],
  );

  const remove = useCallback(async (): Promise<boolean> => {
    if (!token) return false;
    setSaving(true);
    const res = await removeReview(courseId, token);
    setSaving(false);
    if (res.error !== undefined) {
      setSaveError(res.error);
      return false;
    }
    setSaveError("");
    await reload();
    return true;
  }, [courseId, token, reload]);

  return { list, loading, error, reload, save, remove, saving, saveError };
}
