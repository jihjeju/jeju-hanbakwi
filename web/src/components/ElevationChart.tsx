// 코스 높이 그래프 (SVG). 계산은 lib/course.ts 의 profileChart 가 하고, 여기서는 그리기만 합니다.
import { formatDistance, profileChart } from "@/lib/course";

const W = 600;
const H = 140;

export function ElevationChart({ profile }: { profile: [number, number][] }) {
  const chart = profileChart(profile, W, H);
  if (!chart) return <p className="text-sm text-muted">높이 자료가 없어요.</p>;

  return (
    <figure className="space-y-1">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`높이 그래프: 가장 낮은 곳 ${chart.minEle}m, 가장 높은 곳 ${chart.maxEle}m`}
        className="h-36 w-full"
      >
        <path d={chart.area} className="fill-primary/15" />
        <path d={chart.line} className="fill-none stroke-primary" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="flex justify-between text-xs text-muted">
        <span>출발 0km</span>
        <span>
          해발 {chart.minEle}m ~ {chart.maxEle}m
        </span>
        <span>{formatDistance(chart.totalM)}</span>
      </figcaption>
    </figure>
  );
}
