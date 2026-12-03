// 코스 별점 후기에서 쓰는 순수 함수. 화면 없이 테스트합니다(review.test.ts).
import type { ReviewInput } from "./types";

export const REVIEW_BODY_MAX = 500; // 서버와 같음
export const NICKNAME_MAX = 20;

/** 별 하나의 채움: 별점 3.5 면 1·2·3번째는 full, 4번째는 half, 5번째는 empty */
export function starFill(rating: number, index: number): "full" | "half" | "empty" {
  if (rating >= index + 1) return "full";
  if (rating >= index + 0.5) return "half";
  return "empty";
}

/** 0~5 사이 0.5 단위로 맞춤 (이상한 값은 0) */
export function snapRating(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(5, Math.max(0, Math.round(value * 2) / 2));
}

/** 보내기 전 확인. 문제가 없으면 "" */
export function reviewProblem(input: ReviewInput): string {
  if (snapRating(input.rating) !== input.rating) return "별점은 0~5 사이 0.5 단위로 골라 주세요.";
  if (input.body.length > REVIEW_BODY_MAX) return `글은 ${REVIEW_BODY_MAX}자까지 쓸 수 있어요.`;
  if (input.nickname.trim().length > NICKNAME_MAX) return `이름은 ${NICKNAME_MAX}자까지예요.`;
  return "";
}

/** 후기 날짜: "2026-12-03T09:00:00+00:00" → "2026. 12. 3." (서울 시간) */
export function reviewDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}
