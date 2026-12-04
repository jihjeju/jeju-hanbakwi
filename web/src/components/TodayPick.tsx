// 첫 화면 "오늘 달리기 좋은 코스": 기준 위치(제주시청 또는 내 위치)의 날씨를 보고 서버가 고른 코스 3개 + 까닭 한 줄.
// 서버 컴포넌트. 페이지가 넘겨 준 약속(Promise)을 Suspense 안에서 기다립니다(목록은 먼저 보이게).
// 날씨를 못 받으면(null) 카드를 통째로 숨깁니다 — 날씨 없이 고른 추천은 의미가 없어서.
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { TODAY_PICK } from "@/lib/brand";
import { formatAway, formatDistance } from "@/lib/course";
import type { TodayCourses } from "@/lib/types";
import { RUN_LEVEL, formatTemp } from "@/lib/weather";
import { DifficultyBadge } from "./CourseCard";
import { ICON, TONE } from "./CourseWeather";
import { card } from "./ui";

type Props = { today: Promise<TodayCourses | null>; myPosition: boolean };

export async function TodayPick({ today, myPosition }: Props) {
  const t = await today;
  if (!t || t.items.length === 0) return null;
  const level = RUN_LEVEL[t.level];
  const NowIcon = ICON[t.now.icon];
  return (
    <section aria-label={TODAY_PICK.title} className={`${card} space-y-2 p-4`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="font-bold">{TODAY_PICK.title}</h2>
        <span className="flex items-center gap-1 text-sm text-muted">
          <NowIcon size={16} className="text-primary" aria-hidden="true" />
          {t.now.label} {formatTemp(t.now.temp)}
        </span>
        <span className={`ml-auto rounded-pill px-2.5 py-0.5 text-xs font-bold ${TONE[level.tone]}`}>{level.label}</span>
      </div>
      <p className="text-sm">{t.reason}</p>
      <ol className="divide-y divide-line">
        {t.items.map((c) => (
          <li key={c.id}>
            <Link href={`/courses/${c.id}`} className="flex items-center gap-2 py-2 hover:text-primary">
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 block text-sm font-semibold">{c.name}</span>
                <span className="block text-xs text-muted">
                  {formatDistance(c.distance_m)} · 오르막 {c.ascent_m}m
                  {c.away_m !== null && ` · ${formatAway(c.away_m, myPosition)}`}
                </span>
              </span>
              <DifficultyBadge value={c.difficulty} />
              <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
      <p className="text-right text-[11px] text-muted">{t.source}</p>
    </section>
  );
}
