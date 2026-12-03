"use client";

// 코스 상세의 버튼 3개: ♥(즐겨찾기, 그림만) · ✓ 완주(글자로 완주했는지 보여 줌) · 공유하기.
// 즐겨찾기·완주한 코스는 이 브라우저에만 저장(hooks/useCourseMarks). 공유는 휴대폰의 공유창(카카오톡 등)을 열고,
// 공유창이 없는 컴퓨터에서는 링크를 복사합니다.
import { Check, Heart, Share2 } from "lucide-react";
import { useState } from "react";
import { useCourseMarks } from "@/hooks/useCourseMarks";
import { COURSE_MARKS } from "@/lib/brand";
import { shareData } from "@/lib/courseMarks";
import type { CourseSummary } from "@/lib/types";

type Course = Pick<CourseSummary, "id" | "name" | "distance_m" | "minutes" | "difficulty">;

const base = "inline-flex items-center justify-center gap-1.5 rounded-pill border px-4 py-2 text-sm font-semibold transition-colors";
const off = "border-line bg-surface text-ink hover:border-primary";
const round = "grid size-10 place-items-center rounded-full border transition-colors";

export function CourseActions({ course }: { course: Course }) {
  const { isFav, isRan, toggleFav, toggleRan } = useCourseMarks();
  const [shareNote, setShareNote] = useState("");
  const [manualUrl, setManualUrl] = useState(""); // 복사도 안 될 때 직접 복사하도록 보여 줄 링크
  const fav = isFav(course.id);
  const ran = isRan(course.id);

  async function share() {
    const data = shareData(course, window.location.origin);
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      if (await copyText(`${data.text}\n${data.url}`)) {
        setShareNote("링크를 복사했어요. 카카오톡 대화창에 붙여 넣어 보세요.");
        return;
      }
    } catch (e) {
      // 공유창을 닫은 것(AbortError)은 문제가 아님
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
    setShareNote("자동으로 복사하지 못했어요. 아래 링크를 길게 눌러(또는 선택해) 복사해 주세요.");
    setManualUrl(data.url);
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-2">
        {/* ♥ 는 그림만. 화면 읽기 프로그램과 마우스를 올렸을 때는 이름으로 알려 줌 */}
        <button
          type="button"
          onClick={() => toggleFav(course.id)}
          aria-pressed={fav}
          aria-label="즐겨찾기"
          title={fav ? "즐겨찾기 빼기" : "즐겨찾기"}
          className={`${round} ${fav ? "border-hard bg-hard/10 text-hard" : off}`}
        >
          <Heart size={18} aria-hidden="true" fill={fav ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          onClick={() => toggleRan(course.id)}
          aria-pressed={ran}
          title={ran ? "완주 표시 빼기" : undefined}
          className={`${base} ${ran ? "border-primary bg-primary text-white" : off}`}
        >
          {/* ✓ 만으로는 무슨 뜻인지 몰라서 글자를 붙임: 누르기 전 "완주 표시", 누른 뒤 "완주했어요" */}
          <Check size={16} aria-hidden="true" strokeWidth={2.6} />
          {ran ? COURSE_MARKS.ranOn : COURSE_MARKS.ranOff}
        </button>
        <button type="button" onClick={share} className={`${base} ${off}`}>
          <Share2 size={16} aria-hidden="true" /> 공유하기
        </button>
      </div>
      {shareNote && (
        <p role="status" className="text-xs text-muted">
          {shareNote}
        </p>
      )}
      {manualUrl && (
        <input
          readOnly
          value={manualUrl}
          aria-label="공유할 링크"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full max-w-sm rounded-pill border border-line bg-sand px-3 py-1.5 text-xs"
        />
      )}
    </div>
  );
}

/** 글 복사: 새 방식(clipboard) → 안 되면 예전 방식(숨긴 칸 + copy 명령). 둘 다 안 되면 false */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement("textarea");
    box.value = text;
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    // execCommand 는 오래된 방식이지만 clipboard 권한이 없을 때의 대안으로 씀
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}
