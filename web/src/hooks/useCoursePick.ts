"use client";

// 지도에서 고른 코스를 기억하고, 목록을 "고른 코스 맨 위 + 그 근처 순"으로 늘어놓습니다.
// 늘어놓는 계산은 lib/course.ts 의 orderAround(순수 함수, 테스트 있음)가 합니다.
import { useState } from "react";
import { orderAround } from "@/lib/course";
import type { CourseSummary } from "@/lib/types";

export function useCoursePick(courses: CourseSummary[]) {
  const [pickedId, setPickedId] = useState<number | null>(null);
  // 필터를 바꿔 목록이 새로 오면, 예전에 고른 코스가 없을 수 있습니다 → orderAround 가 처음 순서로 돌려줌
  const rows = orderAround(courses, pickedId);
  const picked = rows[0]?.course.id === pickedId ? rows[0].course : null;
  return { rows, picked, pick: setPickedId, reset: () => setPickedId(null) };
}
