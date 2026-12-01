"use client";

// 코스 찾기 위쪽: 거리 칩 · 난이도 칩 · 정렬 · 내 위치 버튼 (루트런처럼 칩 한 줄 + 정렬)
import { Loader2, LocateFixed } from "lucide-react";
import { useCourseFilters } from "@/hooks/useCourseFilters";
import { BANDS, DEFAULT_POSITION, DIFFICULTIES, SORTS, type CourseFilters } from "@/lib/course";
import { chip } from "./ui";

const LOCATE_MESSAGE = {
  idle: "",
  finding: "내 위치를 찾는 중이에요...",
  denied: "위치를 받지 못했어요. 브라우저에서 위치 권한을 허용해 주세요.",
  unsupported: "이 브라우저는 위치 찾기를 지원하지 않아요.",
};

export function FilterBar({ filters }: { filters: CourseFilters }) {
  const { go, locateMe, locate, pending } = useCourseFilters(filters);

  return (
    <div className="space-y-3">
      <div role="group" aria-label="거리" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {BANDS.map((b) => (
          <button
            key={b.value}
            type="button"
            aria-pressed={filters.band === b.value}
            className={chip(filters.band === b.value)}
            onClick={() => go({ band: b.value })}
          >
            {b.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="난이도" className="flex gap-1.5">
          {DIFFICULTIES.map((d) => {
            const on = filters.difficulty === d;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                className={`${chip(on)} !px-3 !py-1.5 !text-xs`}
                onClick={() => go({ difficulty: on ? "" : d })}
              >
                {d}
              </button>
            );
          })}
        </div>

        <label className="ml-auto flex items-center gap-1 text-sm">
          <span className="sr-only">정렬</span>
          <select
            value={filters.sort}
            onChange={(e) => go({ sort: e.target.value })}
            className="rounded-pill border border-line bg-surface px-3 py-1.5 text-sm font-medium"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={locateMe}
          disabled={locate === "finding"}
          className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-3 py-1.5 text-sm font-medium hover:border-accent disabled:opacity-60"
        >
          {locate === "finding" ? (
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed size={16} className="text-accent" aria-hidden="true" />
          )}
          내 위치
        </button>
      </div>

      <p className="text-xs text-muted" aria-live="polite">
        {LOCATE_MESSAGE[locate] ||
          (filters.myPosition ? "내 위치 기준이에요." : `위치를 모를 때는 ${DEFAULT_POSITION.label} 기준으로 거리를 보여 줘요.`)}
        {pending && " · 다시 찾는 중..."}
      </p>
    </div>
  );
}
