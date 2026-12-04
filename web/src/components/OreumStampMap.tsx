"use client";

// 오름 도장 지도의 지도 부분 (Leaflet + 그림 지도 바탕). 도장 찍은 오름은 인주 빨강 도장, 아직인 오름은 옅은 점.
// 도장을 누르면 onPick 으로 알려 주고, 고른 오름의 코스 목록은 바깥(OreumStamps)이 그립니다.
// 지도는 한 번만 만들고, 도장·고른 오름이 바뀌면 점만 다시 그립니다. Leaflet 은 브라우저가 있어야 해서 useEffect 안에서 불러옵니다.
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/hooks/useTheme";
import { JEJU_BOUNDS, JEJU_ISLAND, JEJU_MIN_ZOOM, isTouchScreen, mapDragOptions, stampPinHtml } from "@/lib/mapStyle";
import { MapTouchHint } from "./MapTouchHint";
import type { StampBoard } from "@/lib/stamps";

type Props = {
  board: StampBoard;
  pickedId: number | null;
  onPick: (oreumId: number) => void;
};

type MapParts = { L: typeof Leaflet; map: Leaflet.Map; dots: Leaflet.LayerGroup };

/** 색은 globals.css 의 토큰을 읽어 씁니다(값을 여기 다시 적지 않기 위해). 다크 모드면 어두운 값이 나옴. */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
}

export function OreumStampMap({ board, pickedId, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const parts = useRef<Promise<MapParts | null> | null>(null);
  const [creditOpen, setCreditOpen] = useState(false);
  const { theme } = useTheme(); // 밝게·어둡게가 바뀌면 옅은 점 색(muted)을 다시 읽어 그림

  // 1) 지도 만들기 (한 번)
  useEffect(() => {
    let made: MapParts | null = null;
    let cancelled = false;
    parts.current = (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current) return null;
      const map = L.map(box.current, {
        scrollWheelZoom: false,
        ...mapDragOptions(isTouchScreen()),
        minZoom: JEJU_MIN_ZOOM,
        maxBounds: L.latLngBounds(JEJU_BOUNDS),
        maxBoundsViscosity: 1,
        attributionControl: false, // 출처는 ⓘ 버튼으로 (아래)
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(map);
      map.fitBounds(L.latLngBounds(JEJU_ISLAND));
      made = { L, map, dots: L.layerGroup().addTo(map) };
      return made;
    })();
    return () => {
      cancelled = true;
      made?.map.remove();
      parts.current = null;
    };
  }, []);

  // 2) 점·도장 그리기 (도장판이나 고른 오름이 바뀔 때)
  useEffect(() => {
    let cancelled = false;
    parts.current?.then((p) => {
      if (!p || cancelled) return;
      const { L, map, dots } = p;
      dots.clearLayers();
      // 아직 안 간 오름: 옅은 점(이름은 마우스를 올리면). 도장보다 먼저 그려 도장 아래에 깔림
      const faint = token("muted");
      board.rest.forEach((o) => {
        L.circleMarker([o.lat, o.lng], { radius: 3.5, stroke: false, fillColor: faint, fillOpacity: 0.45 })
          .bindTooltip(o.name, { direction: "top" })
          .addTo(dots);
      });
      const ink = token("camellia");
      board.stamps.forEach((o) => {
        const picked = o.id === pickedId;
        const pin = stampPinHtml(ink, picked);
        L.marker([o.lat, o.lng], {
          icon: L.divIcon({ className: "", html: pin.html, iconSize: pin.size, iconAnchor: pin.anchor }),
          title: `${o.name} 도장`, // 화면 읽기·마우스 툴팁
          keyboard: true,
          zIndexOffset: picked ? 1000 : 500,
        })
          .on("click", () => onPick(o.id))
          .addTo(dots);
        if (picked) map.panTo([o.lat, o.lng]);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [board, pickedId, onPick, theme]);

  return (
    // 그림 지도 클래스는 바깥 상자에(지도 상자의 클래스는 Leaflet 이 직접 붙이므로)
    <div className="relative map-illust h-72 sm:h-96">
      <div ref={box} className="absolute inset-0 z-0 rounded-card border border-line bg-primary-soft" />
      <MapTouchHint />
      {/* 지도 출처: OpenStreetMap 라이선스(ODbL) — ⓘ 를 누르면 보이게 */}
      <div className="absolute bottom-2 right-2 z-[500] flex items-center gap-1">
        {creditOpen && (
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="rounded-pill bg-surface/95 px-2 py-0.5 text-[11px] text-muted shadow-sm hover:text-ink"
          >
            © OpenStreetMap 기여자
          </a>
        )}
        <button
          type="button"
          onClick={() => setCreditOpen((v) => !v)}
          aria-label="지도 출처 보기"
          aria-expanded={creditOpen}
          className="grid h-6 w-6 place-items-center rounded-full bg-surface/95 text-muted shadow-sm hover:text-ink"
        >
          <Info size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
