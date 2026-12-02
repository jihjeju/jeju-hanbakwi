"use client";

// 코스 카드의 작은 표시: ♥(즐겨찾기) · ✓ 뛰어봄. 이 브라우저에 저장한 표시를 읽어서 보여 주기만 합니다.
import { Check, Heart } from "lucide-react";
import { useCourseMarks } from "@/hooks/useCourseMarks";

export function CourseMarkBadges({ id }: { id: number }) {
  const { isFav, isRan } = useCourseMarks();
  const fav = isFav(id);
  const ran = isRan(id);
  if (!fav && !ran) return null;
  return (
    <span className="inline-flex items-center gap-1">
      {fav && <Heart size={14} className="text-hard" fill="currentColor" aria-label="즐겨찾기" />}
      {ran && (
        <span className="inline-flex items-center gap-0.5 rounded-pill bg-primary px-2 py-0.5 text-[11px] font-bold text-white">
          <Check size={11} aria-hidden="true" /> 뛰어봄
        </span>
      )}
    </span>
  );
}
