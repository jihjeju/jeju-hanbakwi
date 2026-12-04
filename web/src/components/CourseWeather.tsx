// 코스 상세의 "오늘 달리기 날씨": 출발점의 지금 날씨 · 달리기 좋은지 한 줄 · 앞으로 6시간.
// 서버 컴포넌트. 페이지가 넘겨 준 약속(Promise)을 기다리고, 그동안은 Suspense 가 WeatherLoading 을 보여 줍니다
// (날씨가 늦어도 코스 정보는 먼저 보이게).
import { Cloud, CloudFog, CloudLightning, CloudRain, Droplets, Snowflake, Sun, Wind, type LucideIcon } from "lucide-react";
import type { Weather, WeatherIcon } from "@/lib/types";
import { RUN_LEVEL, formatRain, formatTemp, formatWind, hourLabel } from "@/lib/weather";
import { SunsetLine } from "./SunsetLine";
import { card } from "./ui";

export const ICON: Record<WeatherIcon, LucideIcon> = { sun: Sun, cloud: Cloud, rain: CloudRain, snow: Snowflake, fog: CloudFog, storm: CloudLightning };
// 판단 배지 색 (클래스 이름을 통째로 적어야 Tailwind 가 CSS 를 만듦)
export const TONE = { primary: "bg-primary-soft text-primary", normal: "bg-normal/15 text-normal-ink", hard: "bg-hard/10 text-hard" };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section aria-label="오늘 달리기 날씨" className={`${card} space-y-3 p-4`}>
      <h2 className="font-bold">오늘 달리기 날씨</h2>
      {children}
    </section>
  );
}

export function WeatherLoading() {
  return (
    <Shell>
      <p className="text-sm text-muted">날씨를 불러오는 중이에요...</p>
    </Shell>
  );
}

type Props = { weather: Promise<Weather | null>; distanceM: number; ascentM: number };

export async function CourseWeather({ weather, distanceM, ascentM }: Props) {
  const w = await weather;
  if (!w) {
    return (
      <Shell>
        <p className="text-sm text-muted">지금은 날씨를 불러오지 못했어요. 나가기 전에 날씨를 한 번 더 확인해 주세요.</p>
      </Shell>
    );
  }
  const level = RUN_LEVEL[w.level];
  const NowIcon = ICON[w.now.icon];
  return (
    <Shell>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <NowIcon size={32} className="text-primary" aria-hidden="true" />
          <div>
            <p className="text-2xl font-extrabold tabular-nums">{formatTemp(w.now.temp)}</p>
            <p className="text-xs text-muted">
              {w.now.label} · 체감 {formatTemp(w.now.feels)}
            </p>
          </div>
        </div>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <li className="flex items-center gap-1">
            <Wind size={15} className="text-muted" aria-label="바람" /> {formatWind(w.now.wind_ms, w.now.gust_ms)}
          </li>
          <li className="flex items-center gap-1">
            <Droplets size={15} className="text-muted" aria-label="강수 확률" /> {formatRain(w.now.rain_prob)}
          </li>
        </ul>
        <span className={`ml-auto rounded-pill px-3 py-1 text-sm font-bold ${TONE[level.tone]}`}>{level.label}</span>
      </div>
      <p className="text-sm">{w.advice}</p>
      {/* 해 지기 전에 끝나려면 몇 시까지 출발해야 하는지 (내 페이스 · 브라우저 시각) */}
      <SunsetLine sun={w.sun} distanceM={distanceM} ascentM={ascentM} />
      {w.hours.length > 0 && (
        <ol aria-label="앞으로 6시간" className="grid grid-cols-6 gap-1 text-center text-xs">
          {w.hours.map((h) => {
            const Icon = ICON[h.icon];
            return (
              <li key={h.time} className="rounded-xl bg-sand py-2">
                <p className="text-muted">{hourLabel(h.time)}</p>
                <Icon size={18} className="mx-auto my-1 text-ink" aria-label={h.label} />
                <p className="font-semibold tabular-nums">{formatTemp(h.temp)}</p>
                <p className="text-muted tabular-nums">{formatRain(h.rain_prob)}</p>
              </li>
            );
          })}
        </ol>
      )}
      <p className="text-right text-[11px] text-muted">{w.source}</p>
    </Shell>
  );
}
