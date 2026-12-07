// 코스 찾기 (첫 화면): 인사 → 오늘 달리기 좋은 코스(날씨로 고른 3개) → 거리·난이도 칩, 정렬, 내 위치 → [코스 목록 | 지도] (CourseExplorer)
// 서버 컴포넌트라서 Next 서버가 api 를 불러 목록을 만든 뒤 보냅니다. 필터는 주소의 쿼리에 있습니다.
// 즐겨찾기(♥)는 쿠키(FAV_COOKIE)로 받아 서버에 넘겨, 고른 정렬을 지킨 채 맨 위에 둡니다.
import { cookies } from "next/headers";
import { Suspense } from "react";
import { CourseExplorer } from "@/components/CourseExplorer";
import { FilterBar } from "@/components/FilterBar";
import { ErrorState } from "@/components/States";
import { TodayPick } from "@/components/TodayPick";
import { getCourse, getCourses, getTodayCourses } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { courseListKey, DEFAULT_POSITION, LIST_SIZE, parseFilters, pickedFirst, summaryOf } from "@/lib/course";
import { FAV_COOKIE, parseFavCookie } from "@/lib/courseMarks";
import type { CourseList, CourseSummary } from "@/lib/types";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function HomePage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const fav = parseFavCookie((await cookies()).get(FAV_COOKIE)?.value);
  const center = { lat: filters.lat, lng: filters.lng, label: filters.myPosition ? "내 위치" : DEFAULT_POSITION.label };

  let data: CourseList | null = null;
  let picked: CourseSummary | null = null;
  let error = "";
  try {
    const one = filters.pick ? await getCourse(filters.pick) : null;
    if (one) {
      // 지도에서 고른 코스: 모든 코스 중 그 코스 출발점에서 가까운 10개(필터와 상관없이)
      picked = summaryOf(one); // 길·높이는 목록에 필요 없어 뺌
      const near = await getCourses({ lat: one.start_lat, lng: one.start_lng, sort: "near" }, LIST_SIZE + 1);
      data = { ...near, items: pickedFirst(picked, near.items), total: near.total };
    } else {
      data = await getCourses({ ...filters, fav }, filters.size);
    }
  } catch (e) {
    error = e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요.";
  }

  return (
    <div className="space-y-5">
      <section className="space-y-1 pt-1">
        <h1 className="text-2xl font-extrabold md:text-3xl">{BRAND.greeting}</h1>
        {/* 소개 문장은 넓은 화면에서만: 휴대폰에서는 목록이 너무 아래로 밀려서 */}
        <p className="hidden text-sm text-muted sm:block">{BRAND.tagline} — 실제 걷는 길을 따라 출발점으로 돌아오는 한 바퀴 코스예요.</p>
      </section>

      {/* 검색·지도에서 고른 코스를 볼 때는 목록에 집중하게 숨김. 날씨가 늦거나 없으면 아무것도 안 보임 */}
      {!filters.q && !filters.pick && (
        <Suspense fallback={null}>
          <TodayPick today={getTodayCourses(filters.lat, filters.lng)} myPosition={filters.myPosition} />
        </Suspense>
      )}

      <FilterBar filters={filters} />

      {error ? (
        <ErrorState message={error} retryHref="/" />
      ) : (
        <CourseExplorer
          courses={data!.items}
          nextCursor={data!.next_cursor ?? null}
          listKey={courseListKey(filters, fav)}
          total={data!.total}
          source={data!.source}
          center={center}
          filters={filters}
          picked={picked}
        />
      )}
    </div>
  );
}
