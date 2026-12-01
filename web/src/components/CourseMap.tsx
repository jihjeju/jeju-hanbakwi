"use client";

// 코스 지도 (Leaflet + OpenStreetMap 지도 그림).
//  - 목록 화면: 코스 출발점에 번호 동그라미. 누르면 그 코스의 길(초록 선)과 지나는 오름(▲)을 지도에 그리고
//    코스에 맞춰 확대 + 오름 사진이 든 말풍선 → "코스 보기" 로 상세. 말풍선을 닫으면 길을 지웁니다.
//  - 상세 화면: 코스 길(초록 선)과 출발점.
// Leaflet 은 브라우저(window)가 있어야 해서, 화면이 뜬 뒤 useEffect 안에서 불러옵니다.
import "leaflet/dist/leaflet.css";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { CourseSummary } from "@/lib/types";
import { coursePopupHtml, difficultyTone } from "@/lib/course";

type Props = {
  markers?: CourseSummary[]; // 목록 화면의 출발점들 (순서 = 카드 번호)
  path?: [number, number][]; // 상세 화면의 길 [경도, 위도]
  center: { lat: number; lng: number; label: string }; // 기준 위치(내 위치 또는 제주시청)
  className?: string;
};

/** 색은 globals.css 의 토큰을 읽어 씁니다(값을 여기 다시 적지 않기 위해). */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
}

export function CourseMap({ markers = [], path, center, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    let map: import("leaflet").Map | null = null;
    let cancelled = false;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current) return;
      map = L.map(box.current, { scrollWheelZoom: false, zoomControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자',
      }).addTo(map);

      const bounds = L.latLngBounds([]);

      // 기준 위치(감귤색 점)
      const here = L.latLng(center.lat, center.lng);
      L.circleMarker(here, { radius: 7, color: "#fff", weight: 3, fillColor: token("accent"), fillOpacity: 1 })
        .bindTooltip(center.label)
        .addTo(map);

      if (path && path.length > 1) {
        const line = path.map(([lng, lat]) => L.latLng(lat, lng));
        L.polyline(line, { color: "#fff", weight: 9, opacity: 0.9 }).addTo(map); // 흰 테두리
        L.polyline(line, { color: token("primary"), weight: 5 }).addTo(map);
        L.circleMarker(line[0], { radius: 8, color: "#fff", weight: 3, fillColor: token("primary-dark"), fillOpacity: 1 })
          .bindTooltip("출발 · 도착", { permanent: true, direction: "top", offset: [0, -8] })
          .addTo(map);
        line.forEach((p) => bounds.extend(p));
      } else {
        bounds.extend(here);
      }

      // 번호를 누르면 그리는 "고른 코스" 층. 한 번에 한 코스만 보입니다.
      const picked = L.layerGroup().addTo(map);
      const drawCourse = (c: CourseSummary) => {
        picked.clearLayers();
        // 목록에는 줄인 길(shape, 48점)이 있어 서버를 다시 부르지 않고 바로 그립니다. (자세한 길은 상세 화면)
        const line = c.shape.map(([lng, lat]) => L.latLng(lat, lng));
        if (line.length < 2) return null;
        L.polyline(line, { color: "#fff", weight: 8, opacity: 0.9, interactive: false }).addTo(picked);
        L.polyline(line, { color: token("primary"), weight: 4.5, interactive: false }).addTo(picked);
        c.via_oreums.forEach((o) => {
          const mark = L.divIcon({
            className: "",
            html: `<svg width="18" height="16" viewBox="0 0 18 16" aria-hidden="true"><path d="M9 1 L17 15 L1 15 Z" fill="${token("oreum")}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
            iconSize: [18, 16],
            iconAnchor: [9, 12],
          });
          L.marker([o.lat, o.lng], { icon: mark, interactive: false, keyboard: false })
            .bindTooltip(o.name, { permanent: true, direction: "bottom", offset: [0, 4], className: "oreum-label" })
            .addTo(picked);
        });
        const area = L.latLngBounds(line);
        c.via_oreums.forEach((o) => area.extend([o.lat, o.lng]));
        return area;
      };

      markers.forEach((c, i) => {
        const at = L.latLng(c.start_lat, c.start_lng);
        const color = token(difficultyTone(c.difficulty));
        const icon = L.divIcon({
          className: "",
          html: `<span style="display:flex;width:26px;height:26px;align-items:center;justify-content:center;border-radius:999px;background:${color};color:#fff;font:700 12px/1 var(--font-sans);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${i + 1}</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        L.marker(at, { icon, title: c.name, keyboard: true, zIndexOffset: 1000 })
          .bindPopup(coursePopupHtml(c), { minWidth: 220, maxWidth: 240, className: "oreum-popup" })
          .on("popupopen", (e) => {
            const area = drawCourse(c);
            if (!area) return;
            // 코스가 다 보이게 확대한 뒤, 말풍선이 잘리지 않게 출발점을 조금 아래로 옮깁니다.
            map!.fitBounds(area, { padding: [30, 30], maxZoom: 15, animate: false });
            const h = e.popup.getElement()?.offsetHeight ?? 0;
            map!.panInside(at, { paddingTopLeft: [20, h + 30], paddingBottomRight: [20, 20], animate: false });
          })
          .on("popupclose", () => picked.clearLayers())
          .addTo(map!);
        bounds.extend(at);
      });

      // 말풍선의 "코스 보기" 는 페이지를 새로 읽지 않고 Next 화면 이동으로 엽니다.
      map.on("popupopen", (e) => {
        const link = e.popup.getElement()?.querySelector<HTMLAnchorElement>("a[data-course]");
        link?.addEventListener("click", (ev) => {
          ev.preventDefault();
          router.push(`/courses/${link.dataset.course}`);
        });
      });

      map.fitBounds(bounds.pad(0.1), { maxZoom: path ? 16 : 13 });
    })();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [markers, path, center, router]);

  return <div ref={box} className={`z-0 rounded-card border border-line bg-primary-soft ${className}`} />;
}
