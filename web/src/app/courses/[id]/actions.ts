"use server";

// 코스 후기: 화면(브라우저)이 부르면 Next 서버에서 api 를 불러 결과만 돌려줍니다.
// 서버 액션에서 던진 오류 글은 배포 화면에서 가려지므로 { error } 로 돌려줍니다.
import { deleteMyReview, getReviews, putMyReview } from "@/lib/api";
import type { Review, ReviewInput, ReviewList } from "@/lib/types";

export type Result<T> = { data: T; error?: undefined } | { data?: undefined; error: string };

function failed(e: unknown): { error: string } {
  return { error: e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요." };
}

export async function loadReviews(courseId: number, token: string | null): Promise<Result<ReviewList>> {
  try {
    return { data: await getReviews(courseId, token) };
  } catch (e) {
    return failed(e);
  }
}

export async function saveReview(courseId: number, input: ReviewInput, token: string): Promise<Result<Review>> {
  try {
    return { data: await putMyReview(courseId, input, token) };
  } catch (e) {
    return failed(e);
  }
}

export async function removeReview(courseId: number, token: string): Promise<Result<true>> {
  try {
    await deleteMyReview(courseId, token);
    return { data: true };
  } catch (e) {
    return failed(e);
  }
}
