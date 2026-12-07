// 러닝 코스 화면에서 쓰는 순수 함수(같은 입력 → 같은 출력). 화면 없이 테스트합니다(course.test.ts).

import type { Access, Course, CourseSummary, Difficulty, ViaOreum } from "./types";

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
  { value: "no", label: "번호 순" },
  { value: "name", label: "가나다 순" },
  { value: "rating", label: "별점 순" },
] as const;

/** 별점 표시: 평균 4.46 → "4.5", 후기가 없으면 "" (카드에서 숨김) */
export function formatRating(avg: number | null | undefined, count: number | undefined): string {
  if (avg === null || avg === undefined || !count) return "";
  return `${avg.toFixed(1)} (${count})`;
}

export const DIFFICULTIES: Difficulty[] = ["쉬움", "보통", "어려움"];

/** 코스 찾기 목록·지도에 한 번에 보여 줄 코스 수 */
export const LIST_SIZE = 10;

/** "내 위치 근처"로 볼 거리(곧은 거리, m). 이보다 멀면 "근처에 코스가 없어요" + 가장 가까운 코스 길 안내 — 앱 nearLimitM 과 같음 */
export const NEAR_LIMIT_M = 5000;

/**
 * 내 위치 근처에 코스가 없을 때 가장 가까운 코스, 근처에 있으면 null.
 * ♥ 코스가 맨 위로 올라올 수 있어 첫 칸이 아니라 목록 전체에서 가장 가까운 것을 고릅니다. 거리(away_m)를 모르면 null.
 */
export function nearestIfFar<T extends { away_m: number | null }>(courses: T[], limitM = NEAR_LIMIT_M): T | null {
  let best: T | null = null;
  for (const c of courses) if (c.away_m !== null && (best === null || c.away_m < best.away_m!)) best = c;
  return best && best.away_m! > limitM ? best : null;
}

/** 위치를 모를 때 기준점: 제주시청 */
export const DEFAULT_POSITION = { lat: 33.4996, lng: 126.5312, label: "제주시청" };

export type CourseFilters = {
  band: string;
  sort: string;
  difficulty: string;
  lat: number;
  lng: number;
  myPosition: boolean; // true = 브라우저에서 받은 내 위치, false = 기준점(제주시청)
  q: string; // 검색어 (코스·오름 이름 일부). 위쪽 줄 검색 칸에서 넣습니다
  size: number; // 보여 줄 코스 수 (10, 20, 30 … "더 보기" 마다 10개씩)
  pick: number | null; // 지도에서 고른 코스 번호(id). 있으면 그 코스 + 가까운 코스 10개를 보여 줌
};

/** 카드·지도에 쓸 번호: 코스 고유 번호(no). 예전 서버 응답처럼 번호가 없으면 목록 순서(index+1)로 대신함 */
export function courseNo(c: { no?: number }, index: number): number {
  return c.no && c.no > 0 ? c.no : index + 1;
}

/** 지도를 다시 맞출지 정하는 열쇠: 거리·난이도·정렬·검색·기준 위치가 바뀌면 달라지고,
 *  "더 보기"(size)나 지도에서 고른 코스(pick)만 바뀌면 그대로 → 그때는 보던 확대 정도를 유지 */
export function mapFitKey(f: CourseFilters): string {
  return [f.band, f.difficulty, f.sort, f.q, f.lat, f.lng].join("|");
}

/** 코스 길이 크게 보이게 확대할 때의 가장 큰 확대 정도 (짧은 코스도 너무 가까이 붙지 않게) — 앱 routeMaxZoom 과 같음 */
export const ROUTE_MAX_ZOOM = 15;

/**
 * 코스들의 실제 길(shape) 점 [위도, 경도]. 길 자료가 없는 코스는 출발점.
 * 출발점 번호만으로 맞추면 길이 화면 밖으로 삐져나가서, 고르거나 검색했을 때 길 전체가 크게 보이게 씁니다(앱 routeBounds 와 같음).
 */
export function routePoints(courses: Pick<CourseSummary, "shape" | "start_lat" | "start_lng">[]): [number, number][] {
  return courses.flatMap((c) =>
    c.shape.length ? c.shape.map(([lng, lat]): [number, number] => [lat, lng]) : [[c.start_lat, c.start_lng] as [number, number]],
  );
}

/** 목록을 처음부터 다시 받아야 하는지 가리는 열쇠: 서버에 보내는 조건(거리·난이도·정렬·검색·위치·첫 묶음 크기·즐겨찾기)이
 *  하나라도 바뀌면 달라짐 → 화면은 "더 보기"로 붙인 것과 cursor 를 버리고 처음부터.
 *  지도에서 고른 코스(pick)도 넣음: 고른 코스 목록과 원래 목록을 오갈 때 붙여 둔 것이 섞이지 않게 */
export function courseListKey(f: CourseFilters, fav: number[]): string {
  return JSON.stringify([f.band, f.difficulty, f.sort, f.q, f.lat, f.lng, f.size, f.pick, fav.join(",")]);
}

/** "더 보기" 로 늘릴 수 있는 최대 개수 (서버 /courses 의 size 최대와 같음) */
export const LIST_MAX = 200;

/** 검색어 최대 길이 (서버 /courses 의 q 와 같음) */
export const SEARCH_MAX = 30;

/** 검색어 다듬기: 앞뒤 빈칸을 없애고 30자까지 */
export function cleanSearch(text: string | undefined): string {
  return (text ?? "").trim().slice(0, SEARCH_MAX);
}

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
    q: cleanSearch(one("q")),
    size: listSize(one("size")),
    pick: positiveInt(one("pick")),
  };
}

function positiveInt(value: string | undefined): number | null {
  const n = Number(value);
  return value && Number.isInteger(n) && n > 0 ? n : null;
}

/** 주소의 size → 10 의 배수(10~200). 이상한 값은 10. */
function listSize(value: string | undefined): number {
  const n = positiveInt(value);
  if (!n || n % LIST_SIZE !== 0) return LIST_SIZE;
  return Math.min(n, LIST_MAX);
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

/**
 * 목록·지도·추천에 부르는 출입 상태: "출입 금지"(자연휴식년제 등)만 뺍니다. 서버 /courses?access=
 * 확인된 코스가 아직 적어서 "확인됨"만 보여 주면 목록이 비기 때문에, 나머지는 배지로 알립니다.
 */
export const LIST_ACCESS: Access[] = ["사유지 주의", "일부 통제", "확인됨", "확인 안 됨"];

/** 출입 상태 → 배지 색 이름 (components/ui.ts accessBadge) */
export function accessTone(a: string): "closed" | "caution" | "ok" | "unknown" {
  if (a === "출입 금지") return "closed";
  if (a === "사유지 주의" || a === "일부 통제") return "caution";
  return a === "확인됨" ? "ok" : "unknown";
}

/** 카드에는 알릴 것이 있을 때만 배지 (대부분인 "확인 안 됨"까지 붙이면 배지가 눈에 안 띔) */
export function showAccessOnCard(a: string): boolean {
  return a !== "확인 안 됨";
}

/** 상세 화면의 출입 상태 설명 */
export const ACCESS_HELP: Record<Access, string> = {
  "출입 금지": "자연휴식년제 등으로 지금은 들어갈 수 없는 오름을 지나요. 목록과 추천에서는 뺐어요.",
  "사유지 주의": "땅 주인이 출입을 막았거나 '출입 금지·사유'로 표시된 길을 지나요. 현장 안내판을 꼭 확인하세요.",
  "일부 통제": "지나는 오름의 정상부 등 일부가 닫혀 있어요. 둘레 길은 대개 지날 수 있지만 통제 구역에는 들어가지 마세요.",
  "확인됨": "근거를 보고 달릴 수 있다고 확인한 코스예요. 그래도 현장 안내를 따라 주세요.",
  "확인 안 됨": "지도 자료로 자동으로 만든 코스라 아직 실제로 확인하지 않았어요. 막힌 길이 있으면 현장 안내를 따라 주세요.",
};

/** 근거 출처를 링크로 걸 수 있는가 (OSM 근거는 주소가 아니라 "OpenStreetMap") */
export function isLink(source: string): boolean {
  return /^https?:\/\//.test(source);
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

export type ShapeDrawing = {
  d: string; // 길 SVG 경로
  start: [number, number]; // 출발점
  oreums: { name: string; x: number; y: number }[]; // 지나는 오름 꼭대기 위치(▲)
};

/**
 * 코스 모양 그림: 그 코스의 실제 길(shape, [경도, 위도])을 size×size 칸 안에 맞춰 그릴 SVG 경로로 바꿉니다.
 * 위도에 따라 경도 1도의 실제 거리가 달라서(제주 ≈ 0.84배) 가로를 줄여 실제 모양과 같게 하고,
 * 가로·세로 비율을 지킨 채 가운데에 놓습니다. 북쪽이 위. 점이 2개보다 적으면 null.
 * 지나는 오름(oreums)도 같은 자리 계산으로 올려 ▲ 를 찍고, 칸 밖으로 나가지 않도록 범위에 함께 넣습니다.
 */
export function shapeDrawing(
  shape: [number, number][],
  size = 100,
  pad = 12,
  oreums: ViaOreum[] = [],
): ShapeDrawing | null {
  if (!shape || shape.length < 2) return null;
  const lat0 = shape.reduce((sum, p) => sum + p[1], 0) / shape.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xs = shape.map((p) => p[0] * k);
  const ys = shape.map((p) => -p[1]); // 위도가 클수록(북쪽) 위
  const ox = oreums.map((o) => o.lng * k);
  const oy = oreums.map((o) => -o.lat);
  const minX = Math.min(...xs, ...ox), maxX = Math.max(...xs, ...ox);
  const minY = Math.min(...ys, ...oy), maxY = Math.max(...ys, ...oy);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = (size - pad * 2) / span;
  const offX = (size - (maxX - minX) * scale) / 2;
  const offY = (size - (maxY - minY) * scale) / 2;
  const pts = xs.map((x, i) => [offX + (x - minX) * scale, offY + (ys[i] - minY) * scale] as [number, number]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const at = (x: number, y: number) => ({
    x: Number((offX + (x - minX) * scale).toFixed(1)),
    y: Number((offY + (y - minY) * scale).toFixed(1)),
  });
  return {
    d,
    start: [Number(pts[0][0].toFixed(1)), Number(pts[0][1].toFixed(1))],
    oreums: oreums.map((o, i) => ({ name: o.name, ...at(ox[i], oy[i]) })),
  };
}

/** 오름 표시 ▲ 의 SVG 경로 (꼭대기 x,y 를 가운데로) */
export function oreumMarkPath(x: number, y: number, r = 5): string {
  const f = (n: number) => n.toFixed(1);
  return `M${f(x)} ${f(y - r)} L${f(x + r)} ${f(y + r * 0.7)} L${f(x - r)} ${f(y + r * 0.7)} Z`;
}

/** 코스 모양 그림 SVG 글자 (지도 말풍선용 — 화면의 CourseShape 컴포넌트와 같은 모양, 오름 ▲·이름 포함) */
function shapeSvg(shape: [number, number][], oreums: ViaOreum[] = []): string | null {
  const g = shapeDrawing(shape, 100, 14, oreums);
  if (!g) return null;
  const marks = g.oreums
    .map(
      (o) =>
        `<path d="${oreumMarkPath(o.x, o.y)}" fill="var(--color-oreum)" stroke="var(--color-surface)" stroke-width="1.5" stroke-linejoin="round"/>` +
        `<text x="${o.x}" y="${(o.y + 15).toFixed(1)}" text-anchor="middle" font-size="6" font-weight="700" fill="var(--color-ink)" stroke="var(--color-surface)" stroke-width="2" paint-order="stroke">${escapeHtml(o.name)}</text>`,
    )
    .join("");
  return (
    `<svg viewBox="0 0 100 100" aria-hidden="true">` +
    `<path d="${g.d}" fill="none" stroke="var(--color-surface)" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="${g.d}" fill="none" stroke="var(--color-primary)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
    marks +
    `<circle cx="${g.start[0]}" cy="${g.start[1]}" r="7" fill="none" stroke="var(--color-surface)" stroke-width="4"/>` +
    `<circle cx="${g.start[0]}" cy="${g.start[1]}" r="7" fill="none" stroke="var(--color-accent)" stroke-width="2.2"/></svg>`
  );
}

/** 길 자료가 없을 때 쓰는 초록 언덕 그림 (CourseArt 의 대체 그림과 같은 모양) */
const HILL_SVG =
  '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M2 40 Q12 14 24 9 Q32 5 40 9 Q52 14 62 40 Z" fill="var(--color-primary)"/><path d="M24 10 Q32 17 40 10 Q32 6 24 10 Z" fill="var(--color-primary-dark)"/></svg>';

type PopupCourse = Pick<CourseSummary, "id" | "name" | "via" | "distance_m" | "minutes" | "difficulty"> & {
  shape?: [number, number][];
  via_oreums?: ViaOreum[];
};

/**
 * 지도 번호를 눌렀을 때 뜨는 말풍선(HTML 글자). 코스 그림 → 이름 → 거리·시간·난이도 → "코스 보기".
 * 그림은 그 코스의 실제 길 모양 + 지나는 오름 ▲(길 자료가 없으면 초록 언덕) — 사진은 쓰지 않습니다.
 * 지도(Leaflet)가 HTML 글자를 받으므로 이름 같은 글자는 모두 escape 합니다.
 */
export function coursePopupHtml(c: PopupCourse): string {
  const art = shapeSvg(c.shape ?? [], c.via_oreums ?? []) ?? HILL_SVG;
  return (
    `<div class="oreum-pop"><div class="pop-hill" role="img" aria-label="${escapeHtml(c.name)} 코스 모양">${art}</div>` +
    `<strong>${escapeHtml(c.name)}</strong>` +
    `<p class="pop-meta">${formatDistance(c.distance_m)} · ${formatMinutes(c.minutes)} · ${escapeHtml(c.difficulty)}</p>` +
    `<a class="pop-go" href="/courses/${c.id}" data-course="${c.id}">코스 보기 →</a></div>`
  );
}

/**
 * 지도에서 고른 코스를 맨 위에, 그 아래에 서버가 찾은 가까운 코스(고른 코스 출발점에서 가까운 순)를 limit 개.
 * 가까운 코스 목록에 고른 코스 자신이 섞여 있으면 뺍니다.
 */
export function pickedFirst<T extends { id: number }>(picked: T, nearby: T[], limit = LIST_SIZE): T[] {
  return [picked, ...nearby.filter((c) => c.id !== picked.id).slice(0, limit)];
}

/** 코스 한 곳(길·높이 포함) → 목록용 모양(길·높이 뺌). 화면으로 보내는 자료를 가볍게 합니다. */
export function summaryOf(course: Course): CourseSummary {
  const copy: Partial<Course> = { ...course };
  delete copy.path;
  delete copy.profile;
  return copy as CourseSummary;
}
