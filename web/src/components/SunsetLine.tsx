"use client";

// 코스 상세 날씨 칸의 해 한 줄: "일몰 17:32 · 이 코스는 예상 시간으로 16:40 전에 출발하세요".
// 예상 시간은 내 페이스로(lib/profile.ts), 글은 lib/weather.ts sunLine 이 만듭니다.
import { Moon, Sunset } from "lucide-react";
import { useJejuClock } from "@/hooks/useJejuClock";
import { useProfile } from "@/hooks/useProfile";
import { personalMinutes } from "@/lib/profile";
import type { SunTimes } from "@/lib/types";
import { sunLine } from "@/lib/weather";

export function SunsetLine({ sun, distanceM, ascentM }: { sun?: SunTimes | null; distanceM: number; ascentM: number }) {
  const { profile } = useProfile();
  const now = useJejuClock();
  if (!now) return null;
  const line = sunLine(sun, personalMinutes(distanceM, ascentM, profile), now);
  if (!line) return null;
  const Icon = line.dark ? Moon : Sunset;
  return (
    <p className={`flex items-start gap-1.5 text-sm ${line.dark ? "font-semibold text-hard" : ""}`}>
      <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {line.text}
    </p>
  );
}
