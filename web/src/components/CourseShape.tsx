// 코스 모양 그림: 그 코스의 실제 길(shape)을 작게 그리고, 지나는 오름을 ▲ 로 표시합니다.
// 모든 코스의 카드·상세에서 씁니다(CourseArt). 감귤색 고리 = 출발점(= 도착점).
// 계산은 lib/course.ts 의 shapeDrawing 이 하고, 여기서는 그리기만 합니다.
import { oreumMarkPath, shapeDrawing } from "@/lib/course";
import type { ViaOreum } from "@/lib/types";

type Props = {
  shape: [number, number][];
  oreums?: ViaOreum[];
  showNames?: boolean; // 큰 그림(상세)에서만 오름 이름을 적습니다
  label: string; // 화면 읽기 프로그램용 이름 (예: "새별오름 둘레 코스")
  className?: string;
};

export function CourseShape({ shape, oreums = [], showNames = false, label, className = "" }: Props) {
  const g = shapeDrawing(shape, 100, showNames ? 14 : 12, oreums);
  if (!g) return null;
  const names = oreums.map((o) => o.name).join(", ");
  return (
    <div
      role="img"
      aria-label={`${label} 코스 모양${names ? ` (지나는 오름: ${names})` : ""}`}
      className={`flex items-center justify-center bg-primary-soft ${className}`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <path d={g.d} fill="none" stroke="var(--color-surface)" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
        <path d={g.d} fill="none" className="stroke-primary" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        {g.oreums.map((o) => (
          <g key={o.name}>
            <path
              d={oreumMarkPath(o.x, o.y, showNames ? 4 : 5)}
              fill="var(--color-oreum)"
              stroke="var(--color-surface)"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
            {showNames && (
              <text
                x={o.x}
                y={o.y + 12}
                textAnchor="middle"
                fontSize={4.5}
                fontWeight={700}
                fill="var(--color-ink)"
                stroke="var(--color-surface)"
                strokeWidth={1.6}
                paintOrder="stroke"
              >
                {o.name}
              </text>
            )}
          </g>
        ))}
        {/* 출발점: 감귤색 고리. 오름에서 출발하는 코스도 고리 안에 ▲ 가 보이게 속을 비웁니다. */}
        <circle cx={g.start[0]} cy={g.start[1]} r={showNames ? 6 : 7} fill="none" stroke="var(--color-surface)" strokeWidth={4} />
        <circle cx={g.start[0]} cy={g.start[1]} r={showNames ? 6 : 7} fill="none" className="stroke-accent" strokeWidth={2.2} />
      </svg>
    </div>
  );
}
