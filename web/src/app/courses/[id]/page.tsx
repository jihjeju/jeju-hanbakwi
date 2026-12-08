// 코스 상세: 제목·난이도·코스 그림 → 짧게 달리기(?km=, 줄인 왕복) → 숫자 6칸(거리·시간·오르막·경사·칼로리·지나는 오름) → 지도(경사도 색·1km·방향) ↔ 높이 그래프
//            → 출발점 길 안내 · 출발점 근처(주차장·화장실·정류장) → 별점 후기 → 같은 오름의 다른 코스 → 기준·출처
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Navigation } from "lucide-react";
import { AccessInfo } from "@/components/AccessInfo";
import { AccessBadge, CourseCard, DifficultyBadge } from "@/components/CourseCard";
import { CourseRouteView } from "@/components/CourseRouteView";
import { CourseArt } from "@/components/CourseArt";
import { CourseActions } from "@/components/CourseActions";
import { CourseReviews } from "@/components/CourseReviews";
import { ShortCoursePicker } from "@/components/ShortCoursePicker";
import { CourseNearby, NearbyLoading } from "@/components/CourseNearby";
import { CourseWeather, WeatherLoading } from "@/components/CourseWeather";
import { GpxButton } from "@/components/GpxButton";
import { PersonalKcal, PersonalMinutes } from "@/components/PersonalStats";
import { ErrorState } from "@/components/States";
import { btnOutline, btnPrimary, card } from "@/components/ui";
import { getCourse, getCourses, getNearby, getShortCourse, getWeather } from "@/lib/api";
import { directionsUrl, formatDistance, kindLabel } from "@/lib/course";
import { pickedKm, shortLabel } from "@/lib/short";
import type { Course, CourseSummary } from "@/lib/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ km?: string | string[] }> };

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

export default async function CoursePage({ params, searchParams }: Props) {
  const { id } = await params;
  const course = await load(id);
  if (course === null) notFound();
  if (course instanceof Error) return <ErrorState message={course.message} retryHref={`/courses/${id}`} />;

  // 짧게 달리기: ?km= 를 골랐으면 줄인 왕복 코스를 받아 지도 · 숫자 · 높이 그래프 · GPX 에 씀.
  // 이름 · 출입 · 후기 · 즐겨찾기 · 근처 시설은 원래 코스 그대로(앱과 같음). 못 받으면 원래 코스 + 안내 한 줄.
  const km = pickedKm((await searchParams).km, course);
  let run: Course = course;
  let shortError = "";
  if (km !== null) {
    try {
      run = (await getShortCourse(course.id, km)) ?? course;
      if (run === course) shortError = "줄인 코스를 찾지 못해 원래 코스를 보여 드려요.";
    } catch {
      shortError = "줄인 코스를 불러오지 못해 원래 코스를 보여 드려요.";
    }
  }
  const shortKm = run === course ? null : km;

  // 같은 오름을 중심으로 한 다른 코스 (실패해도 이 부분만 비웁니다)
  let others: CourseSummary[] = [];
  try {
    others = (await getCourses({ sort: "short", oreum_id: course.oreum_id }, 6)).items.filter((c) => c.id !== course.id);
  } catch {
    others = [];
  }

  const stats = [
    { label: "거리", value: formatDistance(run.distance_m), strong: true },
    // 예상 시간·칼로리는 내 정보(페이스·몸무게)로 다시 계산
    { label: "예상 시간", value: <PersonalMinutes distanceM={run.distance_m} ascentM={run.ascent_m} /> },
    { label: "오르막 합계", value: `${run.ascent_m}m` },
    { label: "가장 가파른 곳", value: `${run.max_grade}%` },
    { label: "칼로리", value: <PersonalKcal distanceM={run.distance_m} /> },
    { label: "지나는 오름", value: `${course.via.length}곳` },
  ];
  const start = { lat: course.start_lat, lng: course.start_lng, label: "출발점" };
  // 출발점 근처 시설: 같은 약속을 목록 칸과 지도 표지가 함께 기다림 (늦거나 실패해도 코스는 먼저 보임)
  const nearby = getNearby(course.start_lat, course.start_lng);

  return (
    <div className="space-y-6">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" /> 코스 목록
      </Link>

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_20rem]">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted">
            <span>{kindLabel(course.kind)}</span>
            <DifficultyBadge value={run.difficulty} />
            {course.access && <AccessBadge value={course.access} />}
          </div>
          <h1 className="text-2xl font-extrabold md:text-3xl">
            {course.name}
            {shortKm !== null && (
              <span className="ml-2 align-middle rounded-pill bg-primary-soft px-2.5 py-0.5 text-sm font-bold text-primary">
                {shortLabel(shortKm)}
              </span>
            )}
          </h1>
          <ul className="flex flex-wrap gap-1.5" aria-label="지나는 오름">
            {course.via.map((name) => (
              <li key={name} className="rounded-pill bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                {name}
              </li>
            ))}
          </ul>
          {/* ♥ 즐겨찾기 · ✓ 완주 · 공유하기 (이 브라우저에 저장, 공유는 휴대폰 공유창/링크 복사) */}
          <CourseActions course={course} />
          {/* 가장 많이 누르는 버튼이라 제목 바로 아래에 (휴대폰에서 지도·그래프 아래면 세 화면쯤 내려야 보였음) */}
          <a
            href={directionsUrl(course.name, course.start_lat, course.start_lng)}
            target="_blank"
            rel="noreferrer"
            className={`${btnPrimary} w-full sm:w-auto`}
          >
            <Navigation size={16} aria-hidden="true" /> 출발점 길 안내
          </a>
        </header>
        {/* 코스 그림: 실제 길 모양 + 지나는 오름 ▲·이름 (사진은 쓰지 않음) */}
        <CourseArt
          shape={run.shape}
          oreums={course.via_oreums}
          showNames
          label={course.name}
          className="aspect-[4/3] w-full rounded-card"
        />
      </div>

      {/* 달려도 되는지: 자연휴식년제·사유지 등 근거와 출처 (근거가 없으면 "확인 안 됨") */}
      <AccessInfo access={course.access} notes={course.access_notes} />

      {/* 짧게 달리기: 원래 코스가 충분히 길 때만 후보가 옴(없으면 칸을 안 보임) */}
      <ShortCoursePicker course={course} selectedKm={shortKm} error={shortError} />

      {/* 오늘 달리기 날씨(출발점): 날씨가 늦어도 코스 정보는 먼저 보이게 Suspense 로 따로 */}
      <Suspense fallback={<WeatherLoading />}>
        <CourseWeather
          weather={getWeather(course.start_lat, course.start_lng)}
          distanceM={run.distance_m}
          ascentM={run.ascent_m}
        />
      </Suspense>

      <dl className="grid grid-cols-3 gap-2 md:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className={`${card} p-3 text-center`}>
            <dt className="text-xs text-muted">{s.label}</dt>
            <dd className={`mt-0.5 font-extrabold ${s.strong ? "text-lg text-primary" : ""}`}>{s.value}</dd>
          </div>
        ))}
      </dl>

      <CourseRouteView key={shortKm ?? 0} path={run.path} profile={run.profile} start={start} nearby={nearby}>
        <div className="flex flex-wrap gap-2">
          <a
            href={`https://www.openstreetmap.org/?mlat=${course.start_lat}&mlon=${course.start_lng}#map=16/${course.start_lat}/${course.start_lng}`}
            target="_blank"
            rel="noreferrer"
            className={btnOutline}
          >
            OpenStreetMap 에서 보기
          </a>
          {/* 가민·애플워치 등에 코스를 넣어 달릴 수 있게 .gpx 파일로 */}
          <GpxButton
            course={shortKm === null ? course : { ...run, name: `${course.name} (${shortLabel(shortKm)})` }}
            pagePath={shortKm === null ? undefined : `/courses/${course.id}?km=${shortKm}`}
          />
        </div>

        <Suspense fallback={<NearbyLoading />}>
          <CourseNearby nearby={nearby} />
        </Suspense>

        <p className="text-xs leading-relaxed text-muted">
          예상 시간·칼로리는 내 페이스·몸무게로 계산해요(오른쪽 위 프로필에서 바꿀 수 있어요). 기본은 1km 6분 30초 + 오르막 20m 마다 1분, 65kg.{" "}
          <Link href="/about" className="underline">
            기준 안내
          </Link>
        </p>
      </CourseRouteView>

      {/* 별점 후기: 누구나 보고, 구글 로그인하면 한 코스에 하나 쓰기·고치기·지우기 */}
      <CourseReviews courseId={course.id} />

      {others.length > 0 && (
        <section className="space-y-3" aria-label="같은 오름의 다른 코스">
          <h2 className="font-bold">같은 오름의 다른 코스</h2>
          {/* grid-cols-1: 긴 코스 이름 카드가 휴대폰 폭을 넘지 않게 (넘으면 휴대폰이 화면을 줄여 아래 탭 줄이 밀려남) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
