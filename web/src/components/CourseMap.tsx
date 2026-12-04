"use client";

// 코스 지도 (Leaflet + OpenStreetMap 지도 그림).
//  - 목록 화면: 코스 출발점에 오름 모양 번호(그림 지도). 누르면 그 코스의 길(초록 선)과 지나는 오름(▲)을 지도에 그리고
//    (지도 확대 정도는 그대로) 코스 그림이 든 말풍선 → "코스 보기" 로 상세. 말풍선을 닫으면 길을 지웁니다.
//  - 상세 화면: 코스 길을 경사도 색(완만·보통·가파름)으로, 1km 표지, 진행 방향 화살표, 출발점.
//    높이 그래프에 손가락·마우스를 올리면 그 지점을 점(hoverAt)으로 보여 줍니다.
// 지도는 한 번만 만들고, 번호(목록)가 바뀌면 번호만 다시 그립니다. 그래서 "더 보기"나 "가까운 코스"로 목록이
// 바뀌어도 보던 확대 정도와 고른 코스의 말풍선이 그대로 남습니다.
// Leaflet 은 브라우저(window)가 있어야 해서, 화면이 뜬 뒤 useEffect 안에서 불러옵니다.
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CourseSummary, NearbyPlace } from "@/lib/types";
import { useProfile } from "@/hooks/useProfile";
import { ROUTE_MAX_ZOOM, courseNo, coursePopupHtml, difficultyTone, routePoints } from "@/lib/course";
import { personalMinutes } from "@/lib/profile";
import { JEJU_BOUNDS, JEJU_MIN_ZOOM, coursePinHtml, isTouchScreen, mapDragOptions, spreadOverlaps } from "@/lib/mapStyle";
import { MapTouchHint } from "./MapTouchHint";
import { NEARBY_KIND, formatNearbyDistance, nearbyPinHtml } from "@/lib/nearby";
import { arrowGaps, arrowMarks, gradeSegments, kmMarks, metersPerPixel, type LngLat } from "@/lib/route";

/** 겹친 번호를 벌릴 때 간격(px): 번호 그림 폭(40)보다 조금 좁게 — 살짝 붙어 보여도 각각 누를 수 있음 */
const PIN_GAP = 36;

type Props = {
  markers?: CourseSummary[]; // 목록 화면의 출발점들 (순서 = 카드 번호)
  ranIds?: number[]; // 완주한 코스 번호들: 지도 번호 위에 노란 왕관
  path?: [number, number][]; // 상세 화면의 길 [경도, 위도]
  profile?: [number, number][]; // 상세 화면의 높이 [거리, 높이] — 길을 경사도 색으로 칠할 때
  hoverAt?: LngLat | null; // 높이 그래프에서 가리킨 지점 [경도, 위도]
  places?: NearbyPlace[]; // 상세 화면: 출발점 근처 주차장·화장실·버스 정류장 작은 표지
  center: { lat: number; lng: number; label: string }; // 기준 위치(내 위치 또는 제주시청)
  pickedId?: number | null; // 지도에서 고른 코스: 번호가 다시 그려진 뒤에도 말풍선을 열어 둠
  onPick?: (courseId: number) => void; // 번호를 눌렀을 때
  fitKey?: string; // 바뀌면 지도를 새 번호들에 맞춰 다시 잡음(조건을 바꿨을 때, lib/course.ts mapFitKey)
  fitToRoutes?: boolean; // 검색 중이면 true: 기준 위치는 빼고 찾은 코스들의 길에 맞춰 크게
  className?: string;
};

type MapParts = {
  L: typeof Leaflet;
  map: Leaflet.Map;
  pins: Leaflet.LayerGroup; // 번호들
  route: Leaflet.LayerGroup; // 고른 코스의 길·오름
  hover: Leaflet.Marker | null; // 높이 그래프에서 가리킨 지점
  fitted: boolean; // 처음 한 번만 번호에 맞춰 화면을 맞춤
};

const NO_PLACES: NearbyPlace[] = []; // 기본값을 매번 새 배열로 만들면 표지 그리기가 그릴 때마다 다시 돎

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

export function CourseMap({
  markers = [],
  ranIds = [],
  path,
  profile,
  hoverAt = null,
  places = NO_PLACES,
  center,
  pickedId = null,
  onPick,
  fitKey = "",
  fitToRoutes = false,
  className = "",
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [creditOpen, setCreditOpen] = useState(false);
  const { profile: me } = useProfile(); // 내 정보 — 말풍선의 예상 시간을 내 페이스로 // ⓘ 를 누르면 지도 출처 글을 펼침
  const parts = useRef<Promise<MapParts | null> | null>(null);
  // 바뀌어도 지도를 다시 만들지 않도록 최신 값만 ref 에 담아 둡니다.
  const pickRef = useRef(onPick);
  const pickedRef = useRef(pickedId);
  const fitKeyRef = useRef(fitKey); // 지난번에 화면을 맞춘 조건
  const fittedPickRef = useRef<number | null>(null); // 지난번에 길에 맞춰 확대한 고른 코스
  const flyingRef = useRef(false); // 고른 코스로 날아가는 중(말풍선은 다 날아간 뒤에 엶)
  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  const { lat, lng, label } = center;
  // 배열은 그릴 때마다 새로 만들어지므로 글로 바꿔 비교(같은 완주 목록이면 번호를 다시 그리지 않게)
  const ranKey = ranIds.join(",");

  // 1) 지도 만들기 (기준 위치·상세 길이 바뀔 때만 새로)
  useEffect(() => {
    let made: MapParts | null = null;
    let cancelled = false;
    parts.current = (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current) return null;
      // 줄여도 제주도가 한 번에 다 보이는 데까지만, 끌어도 제주도 밖으로 나가지 않게 (lib/mapStyle.ts)
      const map = L.map(box.current, {
        scrollWheelZoom: false,
        ...mapDragOptions(isTouchScreen()),
        zoomControl: true,
        minZoom: JEJU_MIN_ZOOM,
        maxBounds: L.latLngBounds(JEJU_BOUNDS),
        maxBoundsViscosity: 1,
        // 오른쪽 아래 "Leaflet | © OpenStreetMap" 글줄 대신 ⓘ 버튼으로 출처를 보여 줌(아래 return)
        attributionControl: false,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
      }).addTo(map);

      // 기준 위치(감귤색 점)
      const here = L.latLng(lat, lng);
      L.circleMarker(here, { radius: 7, color: "#fff", weight: 3, fillColor: token("accent"), fillOpacity: 1 })
        .bindTooltip(label)
        .addTo(map);

      if (path && path.length > 1) {
        const line = path.map(([x, y]) => L.latLng(y, x));
        L.polyline(line, { color: "#fff", weight: 10, opacity: 0.95 }).addTo(map); // 흰 테두리
        // 경사도 색으로 구간마다 다른 색 (lib/route.ts gradeSegments)
        gradeSegments(path, profile ?? []).forEach((seg) => {
          L.polyline(
            seg.coords.map(([x, y]) => L.latLng(y, x)),
            { color: token(seg.tone), weight: 6, lineCap: "round", lineJoin: "round" },
          ).addTo(map);
        });
        // 화면을 먼저 코스에 맞춰야 화살표 간격을 화면 픽셀로 잴 수 있음
        map.fitBounds(L.latLngBounds(line).pad(0.1), { maxZoom: 16 });
        const gaps = arrowGaps(metersPerPixel(map.getCenter().lat, map.getZoom()));
        // 진행 방향 화살표 (500m 마다) — 갔다가 되돌아오는 구간도 방향을 알 수 있게
        //   모양은 단순한 꺾쇠(^ 를 진행 방향으로 돌림), 색은 그 자리 경사 색. 같은 색 길 위에서도 보이게 흰 테두리만 얇게.
        //   이 화면에서 다른 화살표·1km 표지와 겹치는 자리는 옮기거나 뺌(gaps)
        arrowMarks(path, 500, profile ?? [], gaps).forEach(({ at, deg, tone }) => {
          const chevron = "M3.5 10.5 L8 5.5 L12.5 10.5";
          const icon = L.divIcon({
            className: "",
            html: `<svg width="16" height="16" viewBox="0 0 16 16" style="transform:rotate(${deg.toFixed(0)}deg)" aria-hidden="true"><path d="${chevron}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="${chevron}" fill="none" stroke="${token(tone)}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          });
          L.marker([at[1], at[0]], { icon, interactive: false, keyboard: false }).addTo(map);
        });
        // 1km 표지
        kmMarks(path).forEach(({ km, at }) => {
          const icon = L.divIcon({ className: "", html: `<span class="km-pin">${km}km</span>`, iconSize: [34, 18], iconAnchor: [17, 9] });
          L.marker([at[1], at[0]], { icon, interactive: false, keyboard: false, zIndexOffset: 500 }).addTo(map);
        });
        L.circleMarker(line[0], { radius: 8, color: "#fff", weight: 3, fillColor: token("primary-dark"), fillOpacity: 1 })
          .bindTooltip("출발 · 도착", { permanent: true, direction: "top", offset: [0, -8] })
          .addTo(map);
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

      made = { L, map, pins: L.layerGroup().addTo(map), route: L.layerGroup().addTo(map), hover: null, fitted: false };
      return made;
    })();
    return () => {
      cancelled = true;
      made?.map.remove();
      parts.current = null;
    };
  }, [lat, lng, label, path, profile, router]);

  // 3) 높이 그래프에서 가리킨 지점 (가리킬 때마다 점만 옮김)
  useEffect(() => {
    let cancelled = false;
    parts.current?.then((p) => {
      if (cancelled || !p) return;
      if (!hoverAt) {
        p.hover?.remove();
        p.hover = null;
        return;
      }
      const at = p.L.latLng(hoverAt[1], hoverAt[0]);
      if (p.hover) p.hover.setLatLng(at);
      else {
        // 1km 표지·화살표보다 위에 보이도록 표지 층에 가장 높게 둡니다
        const icon = p.L.divIcon({ className: "", html: '<span class="hover-dot"></span>', iconSize: [18, 18], iconAnchor: [9, 9] });
        p.hover = p.L.marker(at, { icon, interactive: false, keyboard: false, zIndexOffset: 3000 }).addTo(p.map);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hoverAt]);

  // 4) 출발점 근처 시설 표지 (근처 자료가 늦게 와도 그때 그림. 지도를 새로 만들면 다시 그림)
  useEffect(() => {
    let cancelled = false;
    let layer: Leaflet.LayerGroup | null = null;
    parts.current?.then((p) => {
      if (cancelled || !p || places.length === 0) return;
      layer = p.L.layerGroup().addTo(p.map);
      places.forEach((place) => {
        const kind = NEARBY_KIND[place.kind];
        const pin = nearbyPinHtml(place.kind, token(kind.tone));
        const icon = p.L.divIcon({ className: "", html: pin.html, iconSize: pin.size, iconAnchor: pin.anchor });
        // 길·1km 표지보다 아래(zIndexOffset 음수)에 두어 코스를 가리지 않게. 누르거나 올리면 이름·거리
        p.L.marker([place.lat, place.lng], { icon, title: `${kind.label} ${place.name}`, zIndexOffset: -500 })
          .bindTooltip(`${place.name} · ${formatNearbyDistance(place.distance_m)}`, { direction: "top", offset: [0, -8] })
          .addTo(layer!);
      });
    });
    return () => {
      cancelled = true;
      layer?.remove();
    };
  }, [places, lat, lng, label, path, profile]);

  // 2) 번호 그리기 (목록이 바뀔 때마다). 확대 정도는 처음 한 번만 맞춥니다.
  useEffect(() => {
    let cancelled = false;
    let stopSpread: (() => void) | null = null;
    pickedRef.current = pickedId;
    parts.current?.then((p) => {
      if (cancelled || !p) return;
      const { L, map, pins, route } = p;
      pins.clearLayers();
      route.clearLayers();
      let pickedMarker: Leaflet.Marker | null = null;
      const made: Leaflet.Marker[] = [];
      const ran = ranKey ? ranKey.split(",").map(Number) : [];

      markers.forEach((c, i) => {
        const crown = ran.includes(c.id) ? token("crown") : undefined;
        const pin = coursePinHtml(courseNo(c, i), token(difficultyTone(c.difficulty)), crown);
        const icon = L.divIcon({ className: "", html: pin.html, iconSize: pin.size, iconAnchor: pin.anchor });
        // riseOnHover: 마우스를 올린 번호를 다른 번호보다 위로(커질 때 가려지지 않게)
        const marker = L.marker([c.start_lat, c.start_lng], {
          icon,
          title: c.name,
          keyboard: true,
          zIndexOffset: 1000,
          riseOnHover: true,
        })
          .bindPopup(coursePopupHtml({ ...c, minutes: personalMinutes(c.distance_m, c.ascent_m, me) }), { minWidth: 220, maxWidth: 240, className: "oreum-popup" })
          .on("popupopen", () => {
            drawRoute(p, c);
            // 이미 고른 코스면 다시 알리지 않음(목록을 또 불러오지 않게)
            if (pickedRef.current !== c.id) pickRef.current?.(c.id);
          })
          .on("popupclose", () => route.clearLayers())
          .addTo(pins);
        if (c.id === pickedId) pickedMarker = marker;
        made.push(marker);
      });

      // 겹치는 번호를 옆으로 나란히 (lib/mapStyle.ts spreadOverlaps). 확대 정도가 바뀔 때마다 다시 계산.
      // Leaflet 이 자리 잡는 transform 은 건드리지 않고 CSS translate 로만 옮김. 말풍선 꼬리도 옮긴 번호를 가리키게
      const spread = () => {
        const at = made.map((m) => map.latLngToLayerPoint(m.getLatLng()));
        const off = spreadOverlaps(at.map((q) => [q.x, q.y]), PIN_GAP);
        made.forEach((m, i) => {
          const [dx, dy] = off[i];
          const el = m.getElement();
          if (el) el.style.translate = dx || dy ? `${dx}px ${dy}px` : "";
          const popup = m.getPopup();
          if (popup) {
            popup.options.offset = L.point(dx, 7 + dy);
            if (popup.isOpen()) popup.update();
          }
        });
      };
      map.on("zoomend", spread);
      stopSpread = () => map.off("zoomend", spread);

      // 조건(거리·난이도 등)이 바뀌었으면 새 번호들이 다 보이게 다시 맞춤 (예: 10km~ 코스는 멀리 있어서 안 보였음)
      if (fitKeyRef.current !== fitKey) {
        fitKeyRef.current = fitKey;
        p.fitted = false;
      }
      const picked = markers.find((c) => c.id === pickedId);
      if (picked && fittedPickRef.current !== picked.id) {
        // 번호를 눌러 고른 코스: 그 코스 길이 화면에 꽉 차게 확대.
        // 위쪽은 말풍선(약 230px) 자리를 비워 둠 — 안 비우면 말풍선이 열리며 지도를 밀어 올려 길 아래쪽이 잘렸음
        const top = Math.min(230, Math.round(map.getSize().y * 0.45));
        const bounds = L.latLngBounds(routePoints([picked]));
        const fit = { paddingTopLeft: [24, top] as Leaflet.PointTuple, paddingBottomRight: [24, 24] as Leaflet.PointTuple, maxZoom: ROUTE_MAX_ZOOM };
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          map.fitBounds(bounds, fit); // 움직임 줄이기를 켠 사람에게는 바로 맞춤
        } else {
          // 툭 바뀌지 않게 0.8초 동안 부드럽게 날아가며 확대. 길은 먼저 그려 날아가는 동안에도 보이게
          drawRoute(p, picked);
          flyingRef.current = true;
          map.flyToBounds(bounds, { ...fit, duration: 0.8 });
          map.once("moveend", () => {
            flyingRef.current = false;
          });
        }
        fittedPickRef.current = picked.id;
        p.fitted = true;
      } else if (!pickedId && fittedPickRef.current !== null) {
        // "원래 목록으로": 고른 코스에 맞췄던 지도를 목록 전체에 다시 맞춤
        fittedPickRef.current = null;
        p.fitted = false;
      }
      if (!p.fitted && markers.length) {
        if (fitToRoutes) {
          // 검색: 제주시청은 빼고 찾은 코스들의 길에 맞춤 (제주시청까지 넣으면 멀리 있는 오름이 작게 보였음)
          map.fitBounds(L.latLngBounds(routePoints(markers)).pad(0.1), { maxZoom: ROUTE_MAX_ZOOM });
        } else {
          const bounds = L.latLngBounds(markers.map((c) => L.latLng(c.start_lat, c.start_lng)));
          bounds.extend(L.latLng(lat, lng));
          map.fitBounds(bounds.pad(0.1), { maxZoom: 13 });
        }
        p.fitted = true;
      }
      // 고른 코스는 번호를 다시 그린 뒤에도 말풍선·길을 그대로 보여 줌.
      // 날아가는 중에 열면 말풍선이 지도를 끌어당겨(autoPan) 움직임이 끊겨서 다 날아간 뒤에 엶
      const openPicked = () => {
        if (!cancelled) (pickedMarker as Leaflet.Marker | null)?.openPopup();
      };
      spread();
      if (flyingRef.current) map.once("moveend", openPicked);
      else openPicked();
    });
    return () => {
      cancelled = true;
      stopSpread?.();
    };
  }, [markers, pickedId, lat, lng, fitKey, fitToRoutes, me, ranKey]);

  return (
    // 그림 지도 클래스는 바깥 상자에 둡니다(지도 상자의 클래스는 Leaflet 이 직접 붙이므로 React 가 덮어쓰면 안 됨)
    <div className={`relative map-illust ${className}`}>
      <div ref={box} className="absolute inset-0 z-0 rounded-card border border-line bg-primary-soft" />
      <MapTouchHint />
      {/* 지도 출처: OpenStreetMap 라이선스(ODbL)는 지도에 출처를 보이게 하라고 해서, 글줄 대신 ⓘ 를 누르면 보이게 함 */}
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
