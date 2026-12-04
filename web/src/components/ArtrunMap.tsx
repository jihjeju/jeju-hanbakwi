"use client";

// 아트런 지도: 원래 도형(점선)과 실제 달릴 길(초록 선), 출발점. 후보를 바꾸면 다시 그림.
// Leaflet 은 브라우저(window)가 있어야 해서, 화면이 뜬 뒤 useEffect 안에서 불러옵니다(CourseMap 과 같은 방식).
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { JEJU_BOUNDS, JEJU_MIN_ZOOM, isTouchScreen, mapDragOptions } from "@/lib/mapStyle";
import { MapTouchHint } from "./MapTouchHint";

type Props = {
  path: [number, number][]; // [경도, 위도]
  target: [number, number][];
  className?: string;
};

/** 색은 globals.css 의 토큰을 읽어 씁니다 */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
}

export function ArtrunMap({ path, target, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | null = null;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current || path.length < 2) return;
      map = L.map(box.current, {
        scrollWheelZoom: false,
        ...mapDragOptions(isTouchScreen()),
        minZoom: JEJU_MIN_ZOOM,
        maxBounds: L.latLngBounds(JEJU_BOUNDS),
        maxBoundsViscosity: 1,
      });
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "© OpenStreetMap",
      }).addTo(map);
      const line = path.map(([x, y]) => L.latLng(y, x));
      L.polyline(line, { color: "#fff", weight: 9, opacity: 0.9, interactive: false }).addTo(map);
      L.polyline(line, { color: token("primary"), weight: 5, lineJoin: "round", interactive: false }).addTo(map);
      // 원래 도형: 감귤색 점선을 길 위에 겹쳐 그림 (길이 도형에서 얼마나 벗어나는지 보이게)
      L.polyline(target.map(([x, y]) => L.latLng(y, x)), {
        color: token("accent"), weight: 2.5, dashArray: "4 7", interactive: false,
      }).addTo(map);
      L.circleMarker(line[0], { radius: 8, color: "#fff", weight: 3, fillColor: token("primary-dark"), fillOpacity: 1 })
        .bindTooltip("출발 · 도착", { permanent: true, direction: "top", offset: [0, -8] })
        .addTo(map);
      map.fitBounds(L.latLngBounds(line).pad(0.08), { maxZoom: 16 });
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [path, target]);

  return (
    <div className={`relative ${className}`}>
      <div ref={box} className="absolute inset-0 z-0 overflow-hidden rounded-card border border-line bg-sand" role="img" aria-label="아트런 코스 지도" />
      <MapTouchHint />
    </div>
  );
}
