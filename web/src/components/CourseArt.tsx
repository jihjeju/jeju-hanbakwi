// 코스 그림: 사진 대신 모든 코스에 쓰는 그림. 그 코스의 실제 길 모양(shape)과 지나는 오름 ▲ 를 그리고,
// 길 자료가 없으면 초록 언덕 그림을 보여 줍니다. (사진을 쓰지 않으니 저작권 걱정·출처 줄이 필요 없음)
import type { ViaOreum } from "@/lib/types";
import { CourseShape } from "./CourseShape";

type Props = {
  shape: [number, number][];
  oreums?: ViaOreum[]; // ▲ 로 표시할 지나는 오름
  showNames?: boolean; // 오름 이름도 적기(큰 그림)
  label: string; // 코스 이름 (화면 읽기 프로그램용)
  className?: string; // 크기·모서리는 부르는 쪽에서 정합니다
};

export function CourseArt({ shape, oreums, showNames, label, className = "" }: Props) {
  if (shape.length >= 2) {
    return <CourseShape shape={shape} oreums={oreums} showNames={showNames} label={label} className={className} />;
  }
  return (
    <div role="img" aria-label={`${label} 그림`} className={`flex items-end justify-center bg-primary-soft ${className}`}>
      {/* 초록 언덕 + 분화구 (색은 globals.css 토큰) */}
      <svg viewBox="0 0 64 40" className="w-3/4" aria-hidden="true">
        <path d="M2 40 Q12 14 24 9 Q32 5 40 9 Q52 14 62 40 Z" className="fill-primary" />
        <path d="M8 38 Q14 18 25 11 Q18 24 17 38 Z" className="fill-white/25" />
        <path d="M24 10 Q32 17 40 10 Q32 6 24 10 Z" className="fill-primary-dark" />
      </svg>
    </div>
  );
}
