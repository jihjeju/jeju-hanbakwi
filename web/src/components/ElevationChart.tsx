"use client";

// 코스 높이 그래프 (SVG). 손가락·마우스를 올리면 그 지점에 세로선과 점, 위에 거리·높이·경사를 보여 주고
// onHover(출발부터 거리 m)로 알려 줍니다 → 지도가 그 지점을 점으로 표시. 계산은 lib/course.ts·lib/route.ts.
import { useState } from "react";
import { formatDistance, profileChart } from "@/lib/course";
import { elevationAt, gradeAt } from "@/lib/route";

const W = 600;
const H = 140;

type Props = {
  profile: [number, number][];
  onHover?: (meters: number | null) => void;
};

export function ElevationChart({ profile, onHover }: Props) {
  const [at, setAt] = useState<number | null>(null); // 가리킨 거리(m)
  const chart = profileChart(profile, W, H);
  if (!chart) return <p className="text-sm text-muted">높이 자료가 없어요.</p>;

  const total = chart.totalM;
  // 그래프 안 위치 계산은 profileChart 와 같은 높이 축을 써야 해서, 축 범위를 같은 규칙으로 다시 구함
  const span = Math.max(chart.maxEle - chart.minEle, 40);
  const bottom = chart.minEle - span * 0.15;
  const yOf = (ele: number) => H - ((ele - bottom) / (span * 1.3)) * H;

  function point(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - box.left) / box.width, 0), 1);
    const d = Math.round(ratio * total);
    setAt(d);
    onHover?.(d);
  }
  function leave() {
    setAt(null);
    onHover?.(null);
  }

  const x = at === null ? 0 : (at / total) * W;
  const ele = at === null ? 0 : elevationAt(profile, at);
  const grade = at === null ? 0 : gradeAt(profile, at);

  return (
    <figure className="space-y-1">
      <div className="relative">
        {at !== null && (
          <p
            className="pointer-events-none absolute -top-1 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-pill bg-ink px-2.5 py-1 text-xs font-semibold text-surface"
            style={{ left: `${Math.min(Math.max((x / W) * 100, 12), 88)}%` }}
            aria-live="polite"
          >
            {formatDistance(at)} · 해발 {Math.round(ele)}m · {grade >= 0 ? "오르막" : "내리막"} {Math.abs(grade).toFixed(0)}%
          </p>
        )}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`높이 그래프: 가장 낮은 곳 ${chart.minEle}m, 가장 높은 곳 ${chart.maxEle}m. 손가락이나 마우스를 올리면 지도에 그 지점이 보여요.`}
          className="h-36 w-full cursor-crosshair touch-none select-none"
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={leave}
          onPointerCancel={leave}
        >
          <path d={chart.area} className="fill-primary/15" />
          <path d={chart.line} className="fill-none stroke-primary" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
          {at !== null && (
            <g>
              <line x1={x} x2={x} y1={0} y2={H} className="stroke-ink/40" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              <circle cx={x} cy={yOf(ele)} r={5} className="fill-ink stroke-surface" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            </g>
          )}
        </svg>
      </div>
      <figcaption className="flex justify-between text-xs text-muted">
        <span>출발 0km</span>
        <span>
          해발 {chart.minEle}m ~ {chart.maxEle}m
        </span>
        <span>{formatDistance(total)}</span>
      </figcaption>
    </figure>
  );
}
