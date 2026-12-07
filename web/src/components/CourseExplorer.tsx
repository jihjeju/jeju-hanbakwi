"use client";

// 코스 찾기 본문: [코스 목록 | 지도].
//  - 첫 10개는 서버가 그려 보내고, 아래 "더 보기"는 cursor 로 다음 10개씩 이어 붙임(useMoreCourses)
//  - 거리·난이도·정렬·검색·위치·♥ 가 바뀌면 붙여 둔 것과 cursor 를 버리고 처음부터
//  - 지도 번호를 누르면 그 코스가 맨 위, 그 아래에 모든 코스 중 그 코스 출발점에서 가까운 10개(서버에서 찾음)
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, MapPinOff, Navigation, RotateCcw } from "lucide-react";
import { useCourseFilters } from "@/hooks/useCourseFilters";
import { syncFavCookie, useCourseMarks } from "@/hooks/useCourseMarks";
import { useMoreCourses } from "@/hooks/useMoreCourses";
import { LIST_SIZE, NEAR_LIMIT_M, directionsUrl, formatDistance, mapFitKey, courseNo, nearestIfFar, type CourseFilters } from "@/lib/course";
import { MY_LOCATION } from "@/lib/brand";
import type { CourseSummary } from "@/lib/types";
import { withGwa } from "@/lib/hangul";
import { CourseCard } from "./CourseCard";
import { CourseMap } from "./CourseMap";
import { Empty } from "./States";
import { btnOutline, btnPrimary } from "./ui";

type Props = {
  courses: CourseSummary[]; // 첫 묶음 (서버가 그림)
  nextCursor: string | null; // 첫 묶음의 next_cursor — "더 보기" 때 그대로 보냄. null 이면 끝
  listKey: string; // 조건 열쇠(courseListKey). 바뀌면 처음부터
  total: number;
  source: string;
  center: { lat: number; lng: number; label: string };
  filters: CourseFilters;
  picked: CourseSummary | null; // 지도에서 고른 코스(있으면 courses = 고른 코스 + 가까운 10개)
};

export function CourseExplorer({ courses: firstPage, nextCursor, listKey, total, source, center, filters, picked }: Props) {
  const { go, pending } = useCourseFilters(filters);
  const more = useMoreCourses(listKey, firstPage, picked ? null : nextCursor, filters);
  const courses = more.courses;
  // 내 위치 기준인데 가장 가까운 코스도 5km 넘게 멀면: 안내 + 그 코스 출발점까지 길 안내
  const far = filters.myPosition && !picked ? nearestIfFar(courses) : null;
  const router = useRouter();
  const { marks } = useCourseMarks();
  const favKey = marks.fav.join(",");
  // ♥ 를 누르거나 처음 열었을 때 쿠키와 다르면, 쿠키를 맞추고 서버에서 목록을 다시 받아 ♥ 코스를 맨 위로
  useEffect(() => {
    if (syncFavCookie(favKey ? favKey.split(",").map(Number) : [])) router.refresh();
  }, [favKey, router]);

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      {/* 지도: 좁은 화면에서는 위, 넓은 화면에서는 오른쪽에 붙어 따라옴 */}
      <div className="md:order-2">
        <CourseMap
          markers={courses}
          ranIds={marks.ran} // 완주한 코스는 번호 위에 노란 왕관
          center={center}
          pickedId={picked?.id ?? null}
          fitKey={mapFitKey(filters)}
          fitToRoutes={Boolean(filters.q)} // 검색하면 찾은 코스 길이 크게 보이게
          onPick={(id) => go({ pick: id })}
          className="h-[34vh] min-h-56 md:sticky md:top-20 md:h-[calc(100vh-7rem)]"
        />
      </div>

      <section aria-label="러닝코스 목록" className="space-y-3 md:order-1" aria-busy={pending}>
        <h2 className="flex flex-wrap items-baseline gap-2 font-bold">
          러닝코스 목록
          <span className="text-sm font-medium text-muted">
            {picked ? `가까운 코스 ${courses.length - 1}개` : `${total}개${total > courses.length ? ` 중 ${courses.length}개` : ""}`}
          </span>
          {picked && (
            <button
              type="button"
              onClick={() => go({ pick: null })}
              className="ml-auto inline-flex items-center gap-1 rounded-pill border border-line bg-surface px-3 py-1 text-xs font-medium hover:border-primary"
            >
              <RotateCcw size={12} aria-hidden="true" /> 원래 목록으로
            </button>
          )}
        </h2>
        {picked && (
          <p className="text-xs text-muted" aria-live="polite">
            지도에서 고른 <b className="text-ink">{picked.name}</b>{withGwa(picked.name).slice(picked.name.length)} 가장 가까운 코스 {LIST_SIZE}개예요. (전체 코스 중)
          </p>
        )}
        {far && (
          <div role="status" className="space-y-2 rounded-card border border-accent/40 bg-accent/10 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold">
              <MapPinOff size={16} className="text-accent" aria-hidden="true" />
              {MY_LOCATION.noneNear(NEAR_LIMIT_M / 1000)}
            </p>
            <p className="text-muted">
              {MY_LOCATION.nearest}: <b className="text-ink">{far.name}</b> ({formatDistance(far.away_m!)})
            </p>
            <a
              href={directionsUrl(far.name, far.start_lat, far.start_lng)}
              target="_blank"
              rel="noreferrer"
              className={`${btnPrimary} w-full sm:w-auto`}
            >
              <Navigation size={16} aria-hidden="true" /> {MY_LOCATION.directions}
            </a>
          </div>
        )}
        {courses.length === 0 ? (
          <Empty title="조건에 맞는 코스가 없어요" hint="거리나 난이도를 바꿔 보세요." />
        ) : (
          <ol className="space-y-3">
            {courses.map((c, i) => (
              <li key={c.id}>
                <CourseCard
                  course={c}
                  index={courseNo(c, i)}
                  myPosition={filters.myPosition}
                  highlight={picked !== null && i === 0}
                  note={
                    picked && i > 0 && c.away_m !== null ? `고른 코스 출발점에서 ${formatDistance(c.away_m)}` : undefined
                  }
                />
              </li>
            ))}
          </ol>
        )}
        {more.error && (
          <div role="alert" className="space-y-1 rounded-card border border-line p-3 text-center text-sm">
            <p className="font-semibold">다음 코스를 불러오지 못했어요</p>
            <p className="text-muted">{more.error}</p>
          </div>
        )}
        {(more.hasMore || more.loading) && (
          <button
            type="button"
            onClick={() => void more.loadMore()}
            disabled={more.loading || pending}
            className={`${btnOutline} w-full`}
          >
            <ChevronDown size={16} aria-hidden="true" />
            {more.loading ? "불러오는 중..." : more.error ? "다시 시도" : `더 보기 (${Math.min(LIST_SIZE, total - courses.length)}개 더)`}
          </button>
        )}
        <p className="pt-2 text-xs text-muted">
          자연휴식년제로 출입 금지인 코스는 뺐어요. 코스는 지도 자료로 자동으로 만들어 대부분 아직 실제로 확인하지 않았으니
          현장 안내판을 따라 주세요.
        </p>
        <p className="text-xs text-muted">{source}</p>
      </section>
    </div>
  );
}
