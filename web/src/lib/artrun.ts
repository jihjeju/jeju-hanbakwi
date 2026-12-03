// 아트런 화면의 계산 (순수 함수 — artrun.test.ts)
import type { ArtCandidate, ArtRun } from "./types";

/** 서버에 보내는 내 위치: 소수 넷째 자리(약 10m)까지만 — 출발점으로 쓰기엔 충분하고 정확한 위치는 덜 드러남 */
export function roundPosition(lat: number, lng: number): { lat: number; lng: number } {
  return { lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4 };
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

/** 차도 비율 말: 30% 넘으면 조심, 자료 범위 밖(null)이면 확인 안 됨 */
export function roadLabel(pct: number | null): { text: string; caution: boolean } {
  if (pct === null) return { text: "차도 비율 확인 안 됨", caution: false };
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
