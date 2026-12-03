"use client";

// 코스 상세의 [지도 | 높이 그래프 + 버튼들]. 그래프에 손가락·마우스를 올리면 지도에 그 지점이 점으로 나옵니다.
// 지도는 길을 경사도 색으로 칠하고, 1km 표지와 진행 방향 화살표를 그립니다. 아래에 색 설명.
import { useEffect, useState } from "react";
import { GRADE_LEGEND, cumulative, pointAt } from "@/lib/route";
import type { Nearby, NearbyPlace } from "@/lib/types";
import { CourseMap } from "./CourseMap";
import { ElevationChart } from "./ElevationChart";
import { card } from "./ui";

type Props = {
  path: [number, number][];
  profile: [number, number][];
  start: { lat: number; lng: number; label: string };
  nearby?: Promise<Nearby | null>; // 출발점 근처 시설: 오는 대로 지도에 표지 (실패하면 표지 없음)
  children?: React.ReactNode; // 그래프 아래(버튼·안내 글)
};

const SWATCH = { easy: "bg-easy", normal: "bg-normal", hard: "bg-hard" } as const;

export function CourseRouteView({ path, profile, start, nearby, children }: Props) {
  const [hoverM, setHoverM] = useState<number | null>(null);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  useEffect(() => {
    let alive = true;
    nearby?.then((n) => alive && setPlaces(n?.items ?? []));
    return () => {
      alive = false;
    };
  }, [nearby]);
  const hoverAt = hoverM === null ? null : pointAt(path, hoverM, cumulative(path));

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="space-y-2">
        <CourseMap path={path} profile={profile} hoverAt={hoverAt} places={places} center={start} className="h-80 md:h-[26rem]" />
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-label="지도 보는 법">
          {GRADE_LEGEND.map((g) => (
            <li key={g.tone} className="flex items-center gap-1.5">
              <span className={`inline-block h-1.5 w-5 rounded-pill ${SWATCH[g.tone]}`} aria-hidden="true" />
              {g.label}
            </li>
          ))}
          <li className="flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
              {/* 지도의 화살표와 같은 꺾쇠(색은 길의 경사 색을 따름 — 설명에서는 글자색) */}
              <path d="M3.5 10.5 L8 5.5 L12.5 10.5" fill="none" className="stroke-muted" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            진행 방향
          </li>
          <li className="flex items-center gap-1.5">
            <span className="km-pin !min-w-0 !px-1.5" aria-hidden="true">1km</span>
            1km 마다
          </li>
        </ul>
      </div>

      <div className="space-y-5">
        <section className={`${card} space-y-2 p-4`} aria-label="높이 그래프">
          <h2 className="flex items-baseline justify-between gap-2 font-bold">
            높이 변화
            <span className="text-xs font-normal text-muted">그래프를 누르거나 손가락을 올려 보세요</span>
          </h2>
          <ElevationChart profile={profile} onHover={setHoverM} />
        </section>
        {children}
      </div>
    </div>
  );
}
