"use client";

// 코스 찾기 본문: [코스 목록 | 지도]. 지도 번호를 누르면 그 코스가 목록 맨 위로 오고,
// 그 아래에 고른 코스 출발점에서 가까운 코스들이 이어집니다. 카드 번호는 지도 번호와 계속 같습니다.
import { RotateCcw } from "lucide-react";
import { useCoursePick } from "@/hooks/useCoursePick";
import { formatDistance } from "@/lib/course";
import type { CourseSummary } from "@/lib/types";
import { CourseCard } from "./CourseCard";
import { CourseMap } from "./CourseMap";
import { Empty } from "./States";

type Props = {
  courses: CourseSummary[];
  total: number;
  source: string;
  center: { lat: number; lng: number; label: string };
  myPosition: boolean;
};

export function CourseExplorer({ courses, total, source, center, myPosition }: Props) {
  const { rows, picked, pick, reset } = useCoursePick(courses);

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* 지도: 좁은 화면에서는 위, 넓은 화면에서는 오른쪽에 붙어 따라옴 */}
      <div className="md:order-2">
        <CourseMap
          markers={courses}
          center={center}
          onPick={pick}
          className="h-[42vh] min-h-64 md:sticky md:top-20 md:h-[calc(100vh-7rem)]"
        />
      </div>

      <section aria-label="러닝코스 목록" className="space-y-3 md:order-1">
        <h2 className="flex flex-wrap items-baseline gap-2 font-bold">
          러닝코스 목록
          <span className="text-sm font-medium text-muted">
            {total}개{total > courses.length && ` 중 ${courses.length}개`}
          </span>
          {picked && (
            <button
              type="button"
              onClick={reset}
              className="ml-auto inline-flex items-center gap-1 rounded-pill border border-line bg-surface px-3 py-1 text-xs font-medium hover:border-primary"
            >
              <RotateCcw size={12} aria-hidden="true" /> 원래 순서로
            </button>
          )}
        </h2>
        {picked && (
          <p className="text-xs text-muted" aria-live="polite">
            지도에서 고른 <b className="text-ink">{picked.name}</b> 과(와) 가까운 코스 순이에요.
          </p>
        )}
        {courses.length === 0 ? (
          <Empty title="조건에 맞는 코스가 없어요" hint="거리나 난이도를 바꿔 보세요." />
        ) : (
          <ol className="space-y-3">
            {rows.map((r, i) => (
              <li key={r.course.id}>
                <CourseCard
                  course={r.course}
                  index={r.number}
                  myPosition={myPosition}
                  highlight={picked !== null && i === 0}
                  note={
                    picked && i > 0 && r.fromPicked !== null ? `고른 코스 출발점에서 ${formatDistance(r.fromPicked)}` : undefined
                  }
                />
              </li>
            ))}
          </ol>
        )}
        <p className="pt-2 text-xs text-muted">{source}</p>
      </section>
    </div>
  );
}
