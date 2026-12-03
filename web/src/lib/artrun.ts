// 아트런 화면의 계산 (순수 함수 — artrun.test.ts)
import { buildQuery } from "./format";
import type { ArtCandidate, ArtRun } from "./types";

export type ArtrunParams = { shape: string; word: string; zone: string; exclude: string; c: number };

/** 주소 쿼리 → 아트런 조건. 이상한 값은 버림 */
export function parseArtrunParams(sp: Record<string, string | string[] | undefined>): ArtrunParams {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v ?? "").trim();
  };
  const c = Number(one("c"));
  return {
    shape: /^[a-z]{1,30}$/.test(one("shape")) ? one("shape") : "",
    word: one("word").slice(0, 20),
    zone: /^[a-z]{1,30}$/.test(one("zone")) ? one("zone") : "",
    exclude: /^[a-z]{1,30}$/.test(one("exclude")) ? one("exclude") : "",
    c: Number.isInteger(c) && c >= 1 && c <= 3 ? c : 1,
  };
}

/** 아트런 주소. 도형·구역을 주소에 두면 새로 고침·링크 공유를 해도 같은 코스가 나옵니다. */
export function artrunHref(p: Partial<ArtrunParams>): string {
  return `/artrun${buildQuery({ shape: p.shape, word: p.word, zone: p.zone, exclude: p.exclude, c: p.c && p.c > 1 ? p.c : "" })}`;
}

/** 고른 후보 (없는 번호면 첫 번째) */
export function pickCandidate(run: ArtRun, rank: number): ArtCandidate | null {
  return run.candidates.find((c) => c.rank === rank) ?? run.candidates[0] ?? null;
}

/** 완성도 말: 도형이 얼마나 알아보기 쉬운지 */
export function scoreLabel(score: number): string {
  if (score >= 80) return "또렷해요";
  if (score >= 65) return "알아볼 만해요";
  return "조금 뭉개져요";
}

/** 차도 비율 말: 30% 넘으면 조심 */
export function roadLabel(pct: number): { text: string; caution: boolean } {
  return pct >= 30 ? { text: `차도 ${pct}% · 인도로 달리세요`, caution: true } : { text: `차도 ${pct}%`, caution: false };
}

/** 0~1 도형 선 → SVG path d (size 칸 안에, 위쪽이 큰 y 를 화면 아래쪽이 큰 y 로 뒤집음, 가장자리 pad 만큼 띄움) */
export function outlinePathD(outline: [number, number][], size = 40, pad = 4): string {
  if (outline.length < 2) return "";
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const k = (size - pad * 2) / span;
  const offX = (size - (Math.max(...xs) - minX) * k) / 2;
  const offY = (size - (Math.max(...ys) - minY) * k) / 2;
  return outline
    .map(([x, y], i) => `${i ? "L" : "M"}${(offX + (x - minX) * k).toFixed(1)} ${(size - offY - (y - minY) * k).toFixed(1)}`)
    .join(" ");
}

/** GPX 파일·화면에 쓰는 코스 이름 */
export function artrunName(run: ArtRun, c: ArtCandidate): string {
  return `아트런 ${run.shape.name} · ${run.zone.name} ${c.rank}안`;
}
