// 코스 모양 그림: 그 코스의 실제 길(shape)을 작게 그립니다. 사진이 없는 코스의 카드·상세에서 사진 자리에 씁니다.
// 계산은 lib/course.ts 의 shapeDrawing 이 하고, 여기서는 그리기만 합니다. 감귤색 점 = 출발점(= 도착점).
import { shapeDrawing } from "@/lib/course";

type Props = {
  shape: [number, number][];
  label: string; // 화면 읽기 프로그램용 이름 (예: "새별오름 둘레 코스")
  className?: string;
};

export function CourseShape({ shape, label, className = "" }: Props) {
  const g = shapeDrawing(shape);
  if (!g) return null;
  return (
    <div role="img" aria-label={`${label} 코스 모양`} className={`flex items-center justify-center bg-primary-soft ${className}`}>
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <path d={g.d} fill="none" stroke="white" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
        <path d={g.d} fill="none" className="stroke-primary" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={g.start[0]} cy={g.start[1]} r={4.5} className="fill-accent" stroke="white" strokeWidth={2} />
      </svg>
    </div>
  );
}
