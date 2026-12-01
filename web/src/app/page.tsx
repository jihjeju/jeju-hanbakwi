// 코스 찾기 (첫 화면): 인사 → 거리·난이도 칩, 정렬, 내 위치 → [코스 목록 | 지도] (CourseExplorer)
// 서버 컴포넌트라서 Next 서버가 api 를 불러 목록을 만든 뒤 보냅니다. 필터는 주소의 쿼리에 있습니다.
import { CourseExplorer } from "@/components/CourseExplorer";
import { FilterBar } from "@/components/FilterBar";
import { ErrorState } from "@/components/States";
import { getCourses } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { DEFAULT_POSITION, parseFilters } from "@/lib/course";
import type { CourseList } from "@/lib/types";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function HomePage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const center = { lat: filters.lat, lng: filters.lng, label: filters.myPosition ? "내 위치" : DEFAULT_POSITION.label };

  let data: CourseList | null = null;
  let error = "";
  try {
    data = await getCourses(filters);
  } catch (e) {
    error = e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요.";
  }

  return (
    <div className="space-y-5">
      <section className="space-y-1 pt-1">
        <h1 className="text-2xl font-extrabold md:text-3xl">{BRAND.greeting}</h1>
        <p className="text-sm text-muted">{BRAND.tagline} — 실제 걷는 길을 따라 출발점으로 돌아오는 한 바퀴 코스예요.</p>
      </section>

      <FilterBar filters={filters} />

      {error ? (
        <ErrorState message={error} retryHref="/" />
      ) : (
        <CourseExplorer
          courses={data!.items}
          total={data!.total}
          source={data!.source}
          center={center}
          myPosition={filters.myPosition}
        />
      )}
    </div>
  );
}
