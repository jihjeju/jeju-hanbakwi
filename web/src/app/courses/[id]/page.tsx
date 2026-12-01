// 코스 상세: 제목·난이도·오름 사진 → 숫자 6칸(거리·시간·오르막·경사·칼로리·지나는 오름) → 지도(길) → 높이 그래프
//            → 출발점 길 안내 → 같은 오름의 다른 코스 → 기준·출처
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Navigation } from "lucide-react";
import { CourseCard, DifficultyBadge } from "@/components/CourseCard";
import { CourseMap } from "@/components/CourseMap";
import { ElevationChart } from "@/components/ElevationChart";
import { OreumPhoto, PhotoCredit } from "@/components/OreumPhoto";
import { ErrorState } from "@/components/States";
import { btnOutline, btnPrimary, card } from "@/components/ui";
import { getCourse, getCourses } from "@/lib/api";
import { directionsUrl, formatDistance, formatMinutes, kindLabel } from "@/lib/course";
import type { Course, CourseSummary } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };

async function load(id: string): Promise<Course | null | Error> {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) return null;
  try {
    return await getCourse(n);
  } catch (e) {
    return e instanceof Error ? e : new Error("알 수 없는 문제가 생겼어요.");
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await load((await params).id);
  return { title: course && !(course instanceof Error) ? course.name : "코스" };
}

export default async function CoursePage({ params }: Props) {
  const { id } = await params;
  const course = await load(id);
  if (course === null) notFound();
  if (course instanceof Error) return <ErrorState message={course.message} retryHref={`/courses/${id}`} />;

  // 같은 오름을 중심으로 한 다른 코스 (실패해도 이 부분만 비웁니다)
  let others: CourseSummary[] = [];
  try {
    others = (await getCourses({ sort: "short", oreum_id: course.oreum_id }, 6)).items.filter((c) => c.id !== course.id);
  } catch {
    others = [];
  }

  const stats = [
    { label: "거리", value: formatDistance(course.distance_m), strong: true },
    { label: "예상 시간", value: formatMinutes(course.minutes) },
    { label: "오르막 합계", value: `${course.ascent_m}m` },
    { label: "가장 가파른 곳", value: `${course.max_grade}%` },
    { label: "칼로리", value: `${course.kcal}kcal` },
    { label: "지나는 오름", value: `${course.via.length}곳` },
  ];
  const start = { lat: course.start_lat, lng: course.start_lng, label: "출발점" };

  return (
    <div className="space-y-6">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> 코스 목록
      </Link>

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_20rem]">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted">
            <span>{kindLabel(course.kind)}</span>
            <DifficultyBadge value={course.difficulty} />
          </div>
          <h1 className="text-2xl font-extrabold md:text-3xl">{course.name}</h1>
          <ul className="flex flex-wrap gap-1.5" aria-label="지나는 오름">
            {course.via.map((name) => (
              <li key={name} className="rounded-pill bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                {name}
              </li>
            ))}
          </ul>
        </header>
        <figure className="space-y-1.5">
          <OreumPhoto
            url={course.image_url}
            name={course.via[0] ?? course.name}
            shape={course.shape}
            oreums={course.via_oreums}
            showNames
            shapeLabel={course.name}
            className="aspect-[4/3] w-full rounded-card"
          />
          <PhotoCredit credit={course.image_credit} sourceUrl={course.image_source_url} />
        </figure>
      </div>

      <dl className="grid grid-cols-3 gap-2 md:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className={`${card} p-3 text-center`}>
            <dt className="text-xs text-muted">{s.label}</dt>
            <dd className={`mt-0.5 font-extrabold ${s.strong ? "text-lg text-primary" : ""}`}>{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <CourseMap path={course.path} center={start} className="h-80 md:h-[26rem]" />

        <div className="space-y-5">
          <section className={`${card} space-y-2 p-4`} aria-label="높이 그래프">
            <h2 className="font-bold">높이 변화</h2>
            <ElevationChart profile={course.profile} />
          </section>

          <div className="flex flex-wrap gap-2">
            <a
              href={directionsUrl(course.name, course.start_lat, course.start_lng)}
              target="_blank"
              rel="noreferrer"
              className={btnPrimary}
            >
              <Navigation size={16} aria-hidden="true" /> 출발점 길 안내
            </a>
            <a
              href={`https://www.openstreetmap.org/?mlat=${course.start_lat}&mlon=${course.start_lng}#map=16/${course.start_lat}/${course.start_lng}`}
              target="_blank"
              rel="noreferrer"
              className={btnOutline}
            >
              OpenStreetMap 에서 보기
            </a>
          </div>

          <p className="text-xs leading-relaxed text-muted">
            예상 시간은 1km 6분 30초 + 오르막 20m 마다 1분, 칼로리는 몸무게 65kg 기준이에요.{" "}
            <Link href="/about" className="underline">
              기준 안내
            </Link>
          </p>
        </div>
      </div>

      {others.length > 0 && (
        <section className="space-y-3" aria-label="같은 오름의 다른 코스">
          <h2 className="font-bold">같은 오름의 다른 코스</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {others.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-muted">길 © OpenStreetMap 기여자 (ODbL) · 높이 AWS Terrain Tiles(Mapzen)</p>
    </div>
  );
}
