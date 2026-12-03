// 코스 카드 한 장. 목록과 "같은 오름의 다른 코스"에서 같이 씁니다.
import Link from "next/link";
import { Clock, MapPin, Star, TrendingUp } from "lucide-react";
import {
  accessTone,
  difficultyTone,
  formatAway,
  formatDistance,
  formatRating,
  kindLabel,
  showAccessOnCard,
} from "@/lib/course";
import type { CourseSummary } from "@/lib/types";
import { CourseArt } from "./CourseArt";
import { CourseMarkBadges } from "./CourseMarkBadges";
import { PersonalMinutes } from "./PersonalStats";
import { accessBadge, card, difficultyBadge } from "./ui";

type Props = {
  course: CourseSummary;
  index?: number; // 코스 고유 번호(no) — 지도 번호와 같음
  myPosition?: boolean;
  highlight?: boolean; // 지도에서 고른 코스(초록 테두리)
  note?: string; // 출발점 거리 대신 보여 줄 안내 (예: "고른 코스 출발점에서 1.2km")
};

export function DifficultyBadge({ value }: { value: string }) {
  return (
    <span className={`rounded-pill px-2.5 py-0.5 text-xs font-bold ${difficultyBadge[difficultyTone(value)]}`}>
      {value}
    </span>
  );
}

/** 출입 상태 배지 (출입 금지 · 사유지 주의 · 일부 통제 · 확인됨 · 확인 안 됨) */
export function AccessBadge({ value }: { value: string }) {
  return (
    <span className={`rounded-pill px-2.5 py-0.5 text-xs font-bold ${accessBadge[accessTone(value)]}`}>{value}</span>
  );
}

export function CourseCard({ course, index, myPosition = false, highlight = false, note }: Props) {
  const away = note ?? (course.away_m !== null ? `출발점까지 ${formatAway(course.away_m, myPosition)}` : "");
  const rating = formatRating(course.rating_avg, course.review_count);
  return (
    <article
      aria-current={highlight ? "true" : undefined}
      className={`${card} transition-shadow hover:shadow-md ${highlight ? "border-primary ring-2 ring-primary" : ""}`}
    >
      <Link href={`/courses/${course.id}`} className="flex gap-3 p-4">
        {index !== undefined && (
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary"
          >
            {index}
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>{kindLabel(course.kind)}</span>
            <DifficultyBadge value={course.difficulty} />
            {/* 서버가 옛 모양(access 없음)으로 답해도 깨지지 않게 */}
            {course.access && showAccessOnCard(course.access) && <AccessBadge value={course.access} />}
            <CourseMarkBadges id={course.id} />
          </div>
          <h3 className="truncate font-bold">{course.name}</h3>
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <div className="font-bold text-primary">
              <dt className="sr-only">거리</dt>
              <dd>{formatDistance(course.distance_m)}</dd>
            </div>
            <div className="flex items-center gap-1 text-muted">
              <dt>
                <Clock size={14} aria-label="예상 시간" />
              </dt>
              <dd>
                {/* 내 페이스로 다시 계산한 예상 시간 */}
                <PersonalMinutes distanceM={course.distance_m} ascentM={course.ascent_m} />
              </dd>
            </div>
            <div className="flex items-center gap-1 text-muted">
              <dt>
                <TrendingUp size={14} aria-label="오르막" />
              </dt>
              <dd>{course.ascent_m}m</dd>
            </div>
            {rating && (
              <div className="flex items-center gap-1 font-semibold text-ink">
                <dt>
                  <Star size={14} className="fill-accent text-accent" aria-label="별점 (후기 수)" />
                </dt>
                <dd>{rating}</dd>
              </div>
            )}
          </dl>
          {away && (
            <p className="flex items-center gap-1 text-xs text-muted">
              <MapPin size={12} aria-hidden="true" />
              {away}
            </p>
          )}
        </div>
        {/* 오른쪽: 그 코스의 실제 길 모양 그림 + 지나는 오름 ▲ (사진은 쓰지 않음) */}
        <CourseArt
          shape={course.shape}
          oreums={course.via_oreums}
          label={course.name}
          className="size-24 shrink-0 self-center rounded-xl md:size-28"
        />
      </Link>
    </article>
  );
}
