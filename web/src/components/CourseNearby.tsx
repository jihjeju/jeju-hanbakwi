// 코스 상세의 "출발점 근처": 1km 안 주차장 · 화장실 · 버스 정류장(종류 아이콘 · 이름 · 거리). 지도에도 같은 색 표지가 뜸.
// 서버 컴포넌트. 페이지가 넘겨 준 약속(Promise)을 기다리고, 그동안은 Suspense 가 NearbyLoading 을 보여 줍니다.
import { BusFront, SquareParking, Toilet, type LucideIcon } from "lucide-react";
import { NEARBY_KIND, formatNearbyDistance, nearbyKindHint } from "@/lib/nearby";
import type { Nearby, NearbyKind } from "@/lib/types";
import { card } from "./ui";

const ICON: Record<NearbyKind, LucideIcon> = { parking: SquareParking, toilet: Toilet, bus_stop: BusFront };
// 아이콘 색 (클래스 이름을 통째로 적어야 Tailwind 가 CSS 를 만듦) — lib/nearby.ts 의 tone 과 같은 색
const TONE: Record<NearbyKind, string> = { parking: "text-sea", toilet: "text-stone-dark dark:text-muted", bus_stop: "text-camellia" };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section aria-label="출발점 근처" className={`${card} space-y-2 p-4`}>
      <h2 className="font-bold">출발점 근처</h2>
      {children}
    </section>
  );
}

export function NearbyLoading() {
  return (
    <Shell>
      <p className="text-sm text-muted">주차장·화장실·버스 정류장을 찾는 중이에요...</p>
    </Shell>
  );
}

export async function CourseNearby({ nearby }: { nearby: Promise<Nearby | null> }) {
  const n = await nearby;
  if (!n) {
    return (
      <Shell>
        <p className="text-sm text-muted">지금은 근처 시설을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
      </Shell>
    );
  }
  if (n.items.length === 0) {
    return (
      <Shell>
        <p className="text-sm text-muted">출발점 {n.radius_m / 1000}km 안에 알려진 주차장·화장실·버스 정류장이 없어요. 물과 교통편을 미리 챙기세요.</p>
        <p className="text-right text-[11px] text-muted">{n.source}</p>
      </Shell>
    );
  }
  return (
    <Shell>
      <ul className="divide-y divide-line">
        {n.items.map((p) => {
          const Icon = ICON[p.kind];
          return (
            <li key={`${p.kind}-${p.lat}-${p.lng}`} className="flex items-center gap-2 py-1.5 text-sm">
              <Icon size={18} className={`shrink-0 ${TONE[p.kind]}`} aria-label={NEARBY_KIND[p.kind].label} />
              <span className="min-w-0 flex-1 truncate">
                {p.name}
                {nearbyKindHint(p.kind, p.name) && <span className="text-xs text-muted"> · {nearbyKindHint(p.kind, p.name)}</span>}
              </span>
              <span className="shrink-0 text-xs text-muted tabular-nums">{formatNearbyDistance(p.distance_m)}</span>
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] leading-relaxed text-muted">
        곧은 거리예요. 지도의 표지(P 주차장 · WC 화장실 · 버스 정류장)로 자리를 볼 수 있어요. 자료 {n.source}
      </p>
    </Shell>
  );
}
