"use client";

// 코스 지도 (Leaflet + OpenStreetMap 지도 그림).
//  - 목록 화면: 코스 출발점에 번호 동그라미. 누르면 그 코스의 길(초록 선)과 지나는 오름(▲)을 지도에 그리고
//    (지도 확대 정도는 그대로) 오름 사진이 든 말풍선 → "코스 보기" 로 상세. 말풍선을 닫으면 길을 지웁니다.
//  - 상세 화면: 코스 길(초록 선)과 출발점.
// 지도는 한 번만 만들고, 번호(목록)가 바뀌면 번호만 다시 그립니다. 그래서 "더 보기"나 "가까운 코스"로 목록이
// 바뀌어도 보던 확대 정도와 고른 코스의 말풍선이 그대로 남습니다.
// Leaflet 은 브라우저(window)가 있어야 해서, 화면이 뜬 뒤 useEffect 안에서 불러옵니다.
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { CourseSummary } from "@/lib/types";
import { coursePopupHtml, difficultyTone } from "@/lib/course";

type Props = {
  markers?: CourseSummary[]; // 목록 화면의 출발점들 (순서 = 카드 번호)
  path?: [number, number][]; // 상세 화면의 길 [경도, 위도]
  center: { lat: number; lng: number; label: string }; // 기준 위치(내 위치 또는 제주시청)
  pickedId?: number | null; // 지도에서 고른 코스: 번호가 다시 그려진 뒤에도 말풍선을 열어 둠
  onPick?: (courseId: number) => void; // 번호를 눌렀을 때
  className?: string;
};

type MapParts = {
  L: typeof Leaflet;
  map: Leaflet.Map;
  pins: Leaflet.LayerGroup; // 번호들
  route: Leaflet.LayerGroup; // 고른 코스의 길·오름
  fitted: boolean; // 처음 한 번만 번호에 맞춰 화면을 맞춤
};

/** 색은 globals.css 의 토큰을 읽어 씁니다(값을 여기 다시 적지 않기 위해). */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
}

/** 고른 코스의 길(목록의 줄인 길 shape, 48점)과 지나는 오름 ▲·이름표를 그립니다. */
function drawRoute({ L, route }: MapParts, c: CourseSummary) {
  route.clearLayers();
  const line = c.shape.map(([lng, lat]) => L.latLng(lat, lng));
  if (line.length < 2) return;
  L.polyline(line, { color: "#fff", weight: 8, opacity: 0.9, interactive: false }).addTo(route);
  L.polyline(line, { color: token("primary"), weight: 4.5, interactive: false }).addTo(route);
  c.via_oreums.forEach((o) => {
    const mark = L.divIcon({
      className: "",
      html: `<svg width="18" height="16" viewBox="0 0 18 16" aria-hidden="true"><path d="M9 1 L17 15 L1 15 Z" fill="${token("oreum")}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
      iconSize: [18, 16],
      iconAnchor: [9, 12],
    });
    L.marker([o.lat, o.lng], { icon: mark, interactive: false, keyboard: false })
      .bindTooltip(o.name, { permanent: true, direction: "bottom", offset: [0, 4], className: "oreum-label" })
      .addTo(route);
  });
}

export function CourseMap({ markers = [], path, center, pickedId = null, onPick, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const parts = useRef<Promise<MapParts | null> | null>(null);
  // 바뀌어도 지도를 다시 만들지 않도록 최신 값만 ref 에 담아 둡니다.
  const pickRef = useRef(onPick);
  const pickedRef = useRef(pickedId);
  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  const { lat, lng, label } = center;

  // 1) 지도 만들기 (기준 위치·상세 길이 바뀔 때만 새로)
  useEffect(() => {
    let made: MapParts | null = null;
    let cancelled = false;
    parts.current = (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current) return null;
      const map = L.map(box.current, { scrollWheelZoom: false, zoomControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자',
      }).addTo(map);

      // 기준 위치(감귤색 점)
      const here = L.latLng(lat, lng);
      L.circleMarker(here, { radius: 7, color: "#fff", weight: 3, fillColor: token("accent"), fillOpacity: 1 })
        .bindTooltip(label)
        .addTo(map);

      if (path && path.length > 1) {
        const line = path.map(([x, y]) => L.latLng(y, x));
        L.polyline(line, { color: "#fff", weight: 9, opacity: 0.9 }).addTo(map); // 흰 테두리
        L.polyline(line, { color: token("primary"), weight: 5 }).addTo(map);
        L.circleMarker(line[0], { radius: 8, color: "#fff", weight: 3, fillColor: token("primary-dark"), fillOpacity: 1 })
          .bindTooltip("출발 · 도착", { permanent: true, direction: "top", offset: [0, -8] })
          .addTo(map);
        map.fitBounds(L.latLngBounds(line).pad(0.1), { maxZoom: 16 });
      } else {
        map.setView(here, 12);
      }

      // 말풍선의 "코스 보기" 는 페이지를 새로 읽지 않고 Next 화면 이동으로 엽니다.
      map.on("popupopen", (e) => {
        const link = e.popup.getElement()?.querySelector<HTMLAnchorElement>("a[data-course]");
        link?.addEventListener("click", (ev) => {
          ev.preventDefault();
          router.push(`/courses/${link.dataset.course}`);
        });
      });

      made = { L, map, pins: L.layerGroup().addTo(map), route: L.layerGroup().addTo(map), fitted: false };
      return made;
    })();
    return () => {
      cancelled = true;
      made?.map.remove();
      parts.current = null;
    };
  }, [lat, lng, label, path, router]);

  // 2) 번호 그리기 (목록이 바뀔 때마다). 확대 정도는 처음 한 번만 맞춥니다.
  useEffect(() => {
    let cancelled = false;
    pickedRef.current = pickedId;
    parts.current?.then((p) => {
      if (cancelled || !p) return;
      const { L, map, pins, route } = p;
      pins.clearLayers();
      route.clearLayers();
      let pickedMarker: Leaflet.Marker | null = null;

      markers.forEach((c, i) => {
        const color = token(difficultyTone(c.difficulty));
        const icon = L.divIcon({
          className: "",
          html: `<span class="course-pin" style="display:flex;width:26px;height:26px;align-items:center;justify-content:center;border-radius:999px;background:${color};color:#fff;font:700 12px/1 var(--font-sans);border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">${i + 1}</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        // riseOnHover: 마우스를 올린 번호를 다른 번호보다 위로(커질 때 가려지지 않게)
        const marker = L.marker([c.start_lat, c.start_lng], {
          icon,
          title: c.name,
          keyboard: true,
          zIndexOffset: 1000,
          riseOnHover: true,
        })
          .bindPopup(coursePopupHtml(c), { minWidth: 220, maxWidth: 240, className: "oreum-popup" })
          .on("popupopen", () => {
            drawRoute(p, c);
            // 이미 고른 코스면 다시 알리지 않음(목록을 또 불러오지 않게)
            if (pickedRef.current !== c.id) pickRef.current?.(c.id);
          })
          .on("popupclose", () => route.clearLayers())
          .addTo(pins);
        if (c.id === pickedId) pickedMarker = marker;
      });

      if (!p.fitted && markers.length) {
        const bounds = L.latLngBounds(markers.map((c) => L.latLng(c.start_lat, c.start_lng)));
        bounds.extend(L.latLng(lat, lng));
        map.fitBounds(bounds.pad(0.1), { maxZoom: 13 });
        p.fitted = true;
      }
      // 고른 코스는 번호를 다시 그린 뒤에도 말풍선·길을 그대로 보여 줌 (확대 정도는 그대로)
      (pickedMarker as Leaflet.Marker | null)?.openPopup();
    });
    return () => {
      cancelled = true;
    };
  }, [markers, pickedId, lat, lng]);

  return <div ref={box} className={`z-0 rounded-card border border-line bg-primary-soft ${className}`} />;
}
