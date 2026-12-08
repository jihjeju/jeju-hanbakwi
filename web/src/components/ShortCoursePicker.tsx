// 코스 상세 "짧게 달리기" (앱 ShortCoursePicker 와 같은 내용): 원래 코스 / 줄인 왕복 버전 중 하나 고르기.
// 평소에는 지금 고른 것 한 줄만, 그 줄을 누르면 거리 짧은 순 목록이 펼쳐짐(✓ · 거리 · 원래/왕복 · 난이도 · 오르막).
// 고르면 ?km= 주소로 이동 → 서버가 줄인 코스로 지도 · 숫자 · 높이 그래프를 다시 그림(새 화면이라 목록은 다시 접힘).
import { Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { formatDistance } from "@/lib/course";
import { shortHref, shortItems, shortItemText } from "@/lib/short";
import type { Course } from "@/lib/types";
import { DifficultyBadge } from "./CourseCard";

type Props = {
  course: Pick<Course, "id" | "distance_m" | "difficulty" | "ascent_m" | "short_options">; // 원래 코스
  selectedKm: number | null; // null = 원래 코스
  error?: string; // 줄인 코스를 못 받았을 때 까닭
};

export function ShortCoursePicker({ course, selectedKm, error }: Props) {
  const items = shortItems(course);
  if (items.length === 0) return null;
  const current = items.find((i) => i.km === selectedKm) ?? items[items.length - 1];
  return (
    <section aria-label="짧게 달리기" className="space-y-2">
      <div>
        <h2 className="font-bold">짧게 달리기</h2>
        <p className="text-xs text-muted">출발점에서 코스를 따라 갔다가 같은 길로 돌아와요. 오르막이 적은 방향으로 골랐어요.</p>
      </div>
      <details className="group max-w-md">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-pill bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dark [&::-webkit-details-marker]:hidden">
          {shortItemText(current)}
          <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180" />
        </summary>
        <ul className="mt-2 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {items.map((item) => {
            const on = item.km === current.km;
            return (
              <li key={item.km ?? 0}>
                <Link
                  href={shortHref(course.id, item.km)}
                  scroll={false}
                  aria-current={on ? "true" : undefined}
                  className={`grid grid-cols-[1.5rem_4.5rem_2.75rem_4.5rem_1fr] items-center px-3 py-2.5 text-sm hover:bg-sand ${on ? "bg-primary-soft" : ""}`}
                >
                  <span>{on && <Check size={16} aria-label="고름" className="text-primary" />}</span>
                  <span className="font-bold">{formatDistance(item.distance_m)}</span>
                  <span className="text-xs text-muted">{item.km === null ? "원래" : "왕복"}</span>
                  <span>
                    <DifficultyBadge value={item.difficulty} />
                  </span>
                  <span className="text-right text-xs text-muted">오르막 {item.ascent_m}m</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </details>
      {error && <p className="text-xs text-hard">{error}</p>}
    </section>
  );
}
