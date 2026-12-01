// 코스 찾기 (첫 화면): 인사 → 거리·난이도 칩, 정렬, 내 위치 → [코스 목록 | 지도]
// 서버 컴포넌트라서 Next 서버가 api 를 불러 목록을 만든 뒤 보냅니다. 필터는 주소의 쿼리에 있습니다.
import { CourseCard } from "@/components/CourseCard";
import { CourseMap } from "@/components/CourseMap";
import { FilterBar } from "@/components/FilterBar";
import { Empty, ErrorState } from "@/components/States";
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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {/* 지도: 좁은 화면에서는 위, 넓은 화면에서는 오른쪽에 붙어 따라옴 */}
          <div className="md:order-2">
            <CourseMap
              markers={data!.items}
              center={center}
              className="h-[42vh] min-h-64 md:sticky md:top-20 md:h-[calc(100vh-7rem)]"
            />
          </div>

          <section aria-label="러닝코스 목록" className="space-y-3 md:order-1">
            <h2 className="flex items-baseline gap-2 font-bold">
              러닝코스 목록
              <span className="text-sm font-medium text-muted">
                {data!.total}개{data!.total > data!.items.length && ` 중 ${data!.items.length}개`}
              </span>
            </h2>
            {data!.items.length === 0 ? (
              <Empty title="조건에 맞는 코스가 없어요" hint="거리나 난이도를 바꿔 보세요." />
            ) : (
              <ol className="space-y-3">
                {data!.items.map((c, i) => (
                  <li key={c.id}>
                    <CourseCard course={c} index={i + 1} myPosition={filters.myPosition} />
                  </li>
                ))}
              </ol>
            )}
            <p className="pt-2 text-xs text-muted">{data!.source}</p>
          </section>
        </div>
      )}
    </div>
  );
}
