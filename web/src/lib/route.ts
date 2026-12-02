// 코스 길 계산 (순수 함수 — 화면 없이 테스트합니다: route.test.ts)
// 길(path)은 [경도, 위도] 목록, 높이(profile)는 [출발부터 거리 m, 높이 m] 목록(100m 간격)입니다.
// 서버가 높이를 잴 때 같은 길을 따라 거리를 쟀기 때문에, profile 의 거리로 길 위의 자리를 찾을 수 있습니다.

export type LngLat = [number, number];

/** 두 점 사이 거리(m). 지구를 공으로 보는 하버사인 공식 (서버 course_math.distance_m 과 같음) */
export function distanceM(a: LngLat, b: LngLat): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b[1] - a[1]) / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(b[1])) * Math.sin(r(b[0] - a[0]) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** 각 점까지 출발부터 걸은 거리(m): [0, d1, d1+d2, ...] */
export function cumulative(path: LngLat[]): number[] {
  const out = [0];
  for (let i = 1; i < path.length; i++) out.push(out[i - 1] + distanceM(path[i - 1], path[i]));
  return out;
}

/** 출발부터 d 미터 지점의 자리. 길 밖(0 미만·끝 넘어)은 처음·끝 점. */
export function pointAt(path: LngLat[], d: number, cum: number[] = cumulative(path)): LngLat {
  if (path.length === 0) return [0, 0];
  if (d <= 0) return path[0];
  const total = cum[cum.length - 1];
  if (d >= total) return path[path.length - 1];
  let i = 1;
  while (cum[i] < d) i++;
  const seg = cum[i] - cum[i - 1] || 1;
  const t = (d - cum[i - 1]) / seg;
  const [a, b] = [path[i - 1], path[i]];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** d 미터 지점의 경사(%): 그 지점을 품은 높이 구간의 (높이 차 / 거리). 오르막 +, 내리막 − */
export function gradeAt(profile: [number, number][], d: number): number {
  if (profile.length < 2) return 0;
  let i = 1;
  while (i < profile.length - 1 && profile[i][0] < d) i++;
  const [d0, e0] = profile[i - 1];
  const [d1, e1] = profile[i];
  return d1 > d0 ? ((e1 - e0) / (d1 - d0)) * 100 : 0;
}

/** d 미터 지점의 높이(m) — 앞뒤 높이 사이를 곧게 이어서 */
export function elevationAt(profile: [number, number][], d: number): number {
  if (profile.length === 0) return 0;
  if (d <= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i++) {
    const [d1, e1] = profile[i];
    if (d <= d1) {
      const [d0, e0] = profile[i - 1];
      return e0 + ((e1 - e0) * (d - d0)) / (d1 - d0 || 1);
    }
  }
  return profile[profile.length - 1][1];
}

export type GradeTone = "easy" | "normal" | "hard";

/** 경사 색: 5% 미만 완만(초록) · 5~10% 보통(노랑) · 10% 이상 가파름(주황빨강). 오르막·내리막 모두 같은 기준. */
export function gradeTone(grade: number): GradeTone {
  const g = Math.abs(grade);
  return g >= 10 ? "hard" : g >= 5 ? "normal" : "easy";
}

export const GRADE_LEGEND: { tone: GradeTone; label: string }[] = [
  { tone: "easy", label: "완만 (5% 미만)" },
  { tone: "normal", label: "보통 (5~10%)" },
  { tone: "hard", label: "가파름 (10% 이상)" },
];

export type GradeSegment = { tone: GradeTone; coords: LngLat[] };

/**
 * 길을 경사 색이 같은 구간들로 나눕니다. 높이 구간(100m) 경계마다 길 위에 점을 만들어 끊고,
 * 이웃한 구간의 색이 같으면 한 줄로 합칩니다. (지도에서 구간마다 색을 바꿔 그리기용)
 */
export function gradeSegments(path: LngLat[], profile: [number, number][]): GradeSegment[] {
  if (path.length < 2) return [];
  if (profile.length < 2) return [{ tone: "easy", coords: path }];
  const cum = cumulative(path);
  const total = cum[cum.length - 1];
  const out: GradeSegment[] = [];
  for (let k = 1; k < profile.length; k++) {
    const from = Math.min(profile[k - 1][0], total);
    const to = k === profile.length - 1 ? total : Math.min(profile[k][0], total);
    if (to <= from) continue;
    const tone = gradeTone(gradeAt(profile, (from + to) / 2));
    // 구간 안의 길 점들 + 양 끝 자리
    const coords: LngLat[] = [pointAt(path, from, cum)];
    for (let i = 0; i < path.length; i++) if (cum[i] > from && cum[i] < to) coords.push(path[i]);
    coords.push(pointAt(path, to, cum));
    const last = out[out.length - 1];
    if (last && last.tone === tone) last.coords.push(...coords.slice(1));
    else out.push({ tone, coords });
  }
  return out;
}

/** 1km 마다 표지 자리: [{ km: 1, at }, { km: 2, at }, ...] (끝 점과 겹치는 마지막 km 는 뺌) */
export function kmMarks(path: LngLat[]): { km: number; at: LngLat }[] {
  const cum = cumulative(path);
  const total = cum[cum.length - 1] ?? 0;
  const out: { km: number; at: LngLat }[] = [];
  for (let km = 1; km * 1000 < total - 50; km++) out.push({ km, at: pointAt(path, km * 1000, cum) });
  return out;
}

/** a 에서 b 로 가는 방향(도, 북쪽 0 · 동쪽 90). 위도에 따라 줄어드는 경도를 고쳐서 지도에서 보이는 방향과 맞춤. */
export function bearing(a: LngLat, b: LngLat): number {
  const k = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  const dx = (b[0] - a[0]) * k;
  const dy = b[1] - a[1];
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

/** 기본 간격(m): 화살표끼리 / 화살표와 1km 표지·출발점. 지도에서는 화면 확대에 맞춰 arrowGaps 로 바꿔 넘김 */
export const ARROW_GAP_M = 150;
export const ARROW_MARK_GAP_M = 80;

/** 지도 확대 정도(zoom)에서 화면 1px 이 땅에서 몇 m 인지 (웹 메르카토르, 256px 타일) */
export function metersPerPixel(lat: number, zoom: number): number {
  return (40075016.686 * Math.cos((lat * Math.PI) / 180)) / 2 ** (zoom + 8);
}

/** 화면에서 겹치지 않을 간격(m): 꺾쇠(16px)끼리 26px, 꺾쇠와 1km 표지(가로 34px)·출발점 30px 떨어지게 */
export function arrowGaps(mPerPx: number): { arrowM: number; markM: number } {
  return { arrowM: 26 * mPerPx, markM: 30 * mPerPx };
}

/**
 * 진행 방향 화살표 자리·방향·색: 출발 후 every/2 지점부터 every 마다.
 * 방향은 그 자리 앞뒤 20m 를 이어서 구하고(굽은 길에서도 그 자리의 방향이 되게),
 * 색(tone)은 그 자리의 경사 — 화살표를 길과 같은 경사 색으로 칠하기 위해. 높이 자료가 없으면 완만.
 * 갔다가 되돌아오는 길처럼 다른 화살표·1km 표지·출발점과 겹치는 자리면 길을 따라 조금(100m, 200m) 앞뒤로
 * 옮겨 보고, 그래도 겹치면 그 화살표는 뺍니다.
 */
export function arrowMarks(
  path: LngLat[],
  every = 500,
  profile: [number, number][] = [],
  gaps: { arrowM: number; markM: number } = { arrowM: ARROW_GAP_M, markM: ARROW_MARK_GAP_M },
): { at: LngLat; deg: number; tone: GradeTone }[] {
  const cum = cumulative(path);
  const total = cum[cum.length - 1] ?? 0;
  const out: { at: LngLat; deg: number; tone: GradeTone }[] = [];
  const marks: LngLat[] = path.length ? [path[0], ...kmMarks(path).map((m) => m.at)] : [];
  const taken: LngLat[] = []; // 이미 놓은 화살표
  const free = (p: LngLat) =>
    taken.every((q) => distanceM(p, q) >= gaps.arrowM) && marks.every((q) => distanceM(p, q) >= gaps.markM);
  for (let base = every / 2; base < total - 20; base += every) {
    const d = [0, 100, -100, 200, -200].map((o) => base + o).find((x) => x > 20 && x < total - 20 && free(pointAt(path, x, cum)));
    if (d === undefined) continue; // 둘레 어디에 두어도 겹치면 뺌
    const at = pointAt(path, d, cum);
    taken.push(at);
    out.push({
      at,
      deg: bearing(pointAt(path, d - 20, cum), pointAt(path, d + 20, cum)),
      tone: profile.length >= 2 ? gradeTone(gradeAt(profile, d)) : "easy",
    });
  }
  return out;
}
