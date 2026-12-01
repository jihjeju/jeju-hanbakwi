// 러닝 코스 화면에서 쓰는 순수 함수(같은 입력 → 같은 출력). 화면 없이 테스트합니다(course.test.ts).

import type { CourseSummary, Difficulty } from "./types";

/** 거리 칩. value 는 서버 /courses 의 band 값과 같습니다. */
export const BANDS = [
  { value: "", label: "전체" },
  { value: "0-3", label: "~3km" },
  { value: "3-5", label: "3~5km" },
  { value: "5-10", label: "5~10km" },
  { value: "10-", label: "10km~" },
] as const;

export const SORTS = [
  { value: "near", label: "가까운 순" },
  { value: "easy", label: "완만한 순" },
  { value: "short", label: "짧은 순" },
  { value: "long", label: "긴 순" },
] as const;

export const DIFFICULTIES: Difficulty[] = ["쉬움", "보통", "어려움"];

/** 위치를 모를 때 기준점: 제주시청 */
export const DEFAULT_POSITION = { lat: 33.4996, lng: 126.5312, label: "제주시청" };

export type CourseFilters = {
  band: string;
  sort: string;
  difficulty: string;
  lat: number;
  lng: number;
  myPosition: boolean; // true = 브라우저에서 받은 내 위치, false = 기준점(제주시청)
};

const pick = (value: string | undefined, allowed: readonly string[], fallback: string) =>
  value !== undefined && allowed.includes(value) ? value : fallback;

function coord(value: string | undefined, min: number, max: number): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/** 주소의 쿼리(?band=3-5&lat=..)를 안전한 필터로 바꿉니다. 이상한 값은 기본값으로. */
export function parseFilters(sp: Record<string, string | string[] | undefined>): CourseFilters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const lat = coord(one("lat"), -90, 90);
  const lng = coord(one("lng"), -180, 180);
  const mine = lat !== null && lng !== null;
  return {
    band: pick(one("band"), BANDS.map((b) => b.value), ""),
    sort: pick(one("sort"), SORTS.map((s) => s.value), "near"),
    difficulty: pick(one("difficulty"), DIFFICULTIES, ""),
    lat: mine ? lat : DEFAULT_POSITION.lat,
    lng: mine ? lng : DEFAULT_POSITION.lng,
    myPosition: mine,
  };
}

/** 4820 → "4.8km", 950 → "950m" */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m)}m`;
  return `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)}km`;
}

/** 36 → "36분", 95 → "1시간 35분" */
export function formatMinutes(min: number): string {
  if (min < 60) return `${min}분`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

/** 출발점까지 거리 안내. 기준점이 내 위치가 아니면 기준점 이름을 붙입니다. */
export function formatAway(m: number | null, myPosition: boolean): string {
  if (m === null) return "";
  return `${myPosition ? "내 위치" : DEFAULT_POSITION.label}에서 ${formatDistance(m)}`;
}

export function kindLabel(kind: string): string {
  return kind === "link" ? "오름 잇기" : "오름 둘레";
}

/** 난이도 → globals.css 의 색 토큰 이름 (easy · normal · hard) */
export function difficultyTone(d: string): "easy" | "normal" | "hard" {
  return d === "어려움" ? "hard" : d === "보통" ? "normal" : "easy";
}

export type ProfileChart = {
  line: string; // SVG <path d> — 높이 선
  area: string; // 선 아래를 채우는 면
  minEle: number;
  maxEle: number;
  totalM: number;
};

/**
 * 높이 자료 [[거리, 높이], ...] → width×height 칸에 맞춘 SVG 경로.
 * 높이 축은 가장 낮은 곳~가장 높은 곳이 꽉 차지 않게 위아래로 여유를 둡니다(평평한 길도 납작하게 보이도록 최소 40m 폭).
 */
export function profileChart(profile: [number, number][], width: number, height: number): ProfileChart | null {
  if (profile.length < 2) return null;
  const totalM = profile[profile.length - 1][0] || 1;
  const eles = profile.map((p) => p[1]);
  const minEle = Math.min(...eles);
  const maxEle = Math.max(...eles);
  const span = Math.max(maxEle - minEle, 40);
  const bottom = minEle - span * 0.15;
  const top = bottom + span * 1.3;
  const x = (d: number) => ((d / totalM) * width).toFixed(1);
  const y = (e: number) => (height - ((e - bottom) / (top - bottom)) * height).toFixed(1);
  const line = profile.map(([d, e], i) => `${i ? "L" : "M"}${x(d)} ${y(e)}`).join(" ");
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  return { line, area, minEle, maxEle, totalM };
}

/** 출발점까지 길 안내(카카오맵). 이름과 좌표만 주소에 넣습니다. */
export function directionsUrl(name: string, lat: number, lng: number): string {
  return `https://map.kakao.com/link/to/${encodeURIComponent(name + " 출발점")},${lat},${lng}`;
}

export type LocateStatus = "idle" | "finding" | "denied" | "unavailable" | "timeout" | "unsupported";

/** 브라우저 위치 오류 번호(GeolocationPositionError.code) → 화면 상태. 1 권한 거부, 2 위치 못 찾음, 3 시간 초과 */
export function locateFailure(code: number): LocateStatus {
  if (code === 1) return "denied";
  if (code === 3) return "timeout";
  return "unavailable";
}

/** 상태별 안내 문구 */
export const LOCATE_MESSAGE: Record<LocateStatus, string> = {
  idle: "",
  finding: "내 위치를 찾는 중이에요...",
  denied: "위치 권한이 꺼져 있어요. 주소창 왼쪽 자물쇠(사이트 설정)에서 '위치'를 허용한 뒤 다시 눌러 주세요.",
  unavailable: "이 기기에서 위치를 찾지 못했어요. (PC 는 Windows 설정 > 개인 정보 > 위치를 켜 주세요)",
  timeout: "위치를 찾는 데 너무 오래 걸렸어요. 잠시 뒤 다시 눌러 주세요.",
  unsupported: "이 브라우저는 위치 찾기를 지원하지 않아요.",
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** https 주소만 통과 (지도 말풍선 HTML 에 넣기 전 확인) */
const safeUrl = (u: string | null) => (u && /^https:\/\//.test(u) ? escapeHtml(u) : null);

export type ShapeDrawing = { d: string; start: [number, number] };

/**
 * 코스 모양 그림: 그 코스의 실제 길(shape, [경도, 위도])을 size×size 칸 안에 맞춰 그릴 SVG 경로로 바꿉니다.
 * 위도에 따라 경도 1도의 실제 거리가 달라서(제주 ≈ 0.84배) 가로를 줄여 실제 모양과 같게 하고,
 * 가로·세로 비율을 지킨 채 가운데에 놓습니다. 북쪽이 위. 점이 2개보다 적으면 null.
 */
export function shapeDrawing(shape: [number, number][], size = 100, pad = 12): ShapeDrawing | null {
  if (!shape || shape.length < 2) return null;
  const lat0 = shape.reduce((sum, p) => sum + p[1], 0) / shape.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xs = shape.map((p) => p[0] * k);
  const ys = shape.map((p) => -p[1]); // 위도가 클수록(북쪽) 위
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = (size - pad * 2) / span;
  const offX = (size - (maxX - minX) * scale) / 2;
  const offY = (size - (maxY - minY) * scale) / 2;
  const pts = xs.map((x, i) => [offX + (x - minX) * scale, offY + (ys[i] - minY) * scale] as [number, number]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return { d, start: [Number(pts[0][0].toFixed(1)), Number(pts[0][1].toFixed(1))] };
}

/** 코스 모양 그림 SVG 글자 (지도 말풍선용 — 화면의 CourseShape 컴포넌트와 같은 모양) */
function shapeSvg(shape: [number, number][]): string | null {
  const g = shapeDrawing(shape);
  if (!g) return null;
  return (
    `<svg viewBox="0 0 100 100" aria-hidden="true">` +
    `<path d="${g.d}" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="${g.d}" fill="none" stroke="var(--color-primary)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<circle cx="${g.start[0]}" cy="${g.start[1]}" r="4.5" fill="var(--color-accent)" stroke="#fff" stroke-width="2"/></svg>`
  );
}

/** 사진이 없을 때 쓰는 초록 언덕 그림 (OreumPhoto 의 대체 그림과 같은 모양) */
const HILL_SVG =
  '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M2 40 Q12 14 24 9 Q32 5 40 9 Q52 14 62 40 Z" fill="var(--color-primary)"/><path d="M24 10 Q32 17 40 10 Q32 6 24 10 Z" fill="var(--color-primary-dark)"/></svg>';

type PopupCourse = Pick<
  CourseSummary,
  "id" | "name" | "via" | "distance_m" | "minutes" | "difficulty" | "image_url" | "image_credit" | "image_source_url"
> & { shape?: [number, number][] };

/**
 * 지도 번호를 눌렀을 때 뜨는 말풍선(HTML 글자). 오름 사진 → 이름 → 거리·시간·난이도 → 사진 출처 → "코스 보기".
 * 지도(Leaflet)가 HTML 글자를 받으므로, 이름·출처 같은 글자는 모두 escape 하고 주소는 https 만 넣습니다.
 * 사진이 없거나 불러오지 못하면 그 자리에 그 코스의 실제 길 모양 그림(없으면 초록 언덕)이 보이게 합니다.
 */
export function coursePopupHtml(c: PopupCourse): string {
  const oreum = escapeHtml(c.via[0] ?? c.name);
  const img = safeUrl(c.image_url);
  const fallback = shapeSvg(c.shape ?? []) ?? HILL_SVG;
  const photo = img
    ? `<img src="${img}" alt="${oreum} 사진" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="pop-hill" style="display:none">${fallback}</div>`
    : `<div class="pop-hill" role="img" aria-label="${escapeHtml(c.name)} 코스 모양">${fallback}</div>`;
  const source = safeUrl(c.image_source_url);
  const credit = c.image_credit
    ? `<p class="pop-credit">사진: ${source ? `<a href="${source}" target="_blank" rel="noreferrer">${escapeHtml(c.image_credit)}</a>` : escapeHtml(c.image_credit)}</p>`
    : "";
  return (
    `<div class="oreum-pop">${photo}` +
    `<strong>${escapeHtml(c.name)}</strong>` +
    `<p class="pop-meta">${formatDistance(c.distance_m)} · ${formatMinutes(c.minutes)} · ${escapeHtml(c.difficulty)}</p>` +
    credit +
    `<a class="pop-go" href="/courses/${c.id}" data-course="${c.id}">코스 보기 →</a></div>`
  );
}
