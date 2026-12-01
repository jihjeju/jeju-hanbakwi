"use client";

// 코스 지도 (Leaflet + OpenStreetMap 지도 그림).
//  - 목록 화면: 코스 출발점에 번호 동그라미. 누르면 오름 사진이 든 말풍선 → "코스 보기" 로 상세.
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

      markers.forEach((c, i) => {
        const at = L.latLng(c.start_lat, c.start_lng);
        const color = token(difficultyTone(c.difficulty));
        const icon = L.divIcon({
          className: "",
          html: `<span style="display:flex;width:26px;height:26px;align-items:center;justify-content:center;border-radius:999px;background:${color};color:#fff;font:700 12px/1 var(--font-sans);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${i + 1}</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        L.marker(at, { icon, title: c.name, keyboard: true })
          .bindPopup(coursePopupHtml(c), { minWidth: 220, maxWidth: 240, className: "oreum-popup" })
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
