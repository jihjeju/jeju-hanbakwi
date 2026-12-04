import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// globals.css 의 밝은 화면 색이 글자로 읽히는지(WCAG 4.5:1) 확인합니다. 색을 바꿀 때 흐려지지 않게.
const css = readFileSync(path.resolve(import.meta.dirname, "../app/globals.css"), "utf8");
const token = (name: string) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))![1];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** 흰 바탕 위에 색을 10% 깔았을 때 (bg-easy/10 같은 배지 바탕) */
function tint(hex: string) {
  return "#" + rgb(hex).map((v) => Math.round(v * 0.1 + 255 * 0.9).toString(16).padStart(2, "0")).join("");
}

describe("밝은 화면 글자 대비 (4.5:1 이상)", () => {
  it("초록 글자 · 초록 버튼 위 흰 글자 · 옅은 초록 바탕 위 초록 글자", () => {
    expect(ratio(token("primary"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token("primary"), token("primary-soft"))).toBeGreaterThanOrEqual(4.5);
  });
  it("난이도 배지: 같은 색 10% 바탕 위 글자", () => {
    expect(ratio(token("easy"), tint(token("easy")))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token("hard"), tint(token("hard")))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token("normal-ink"), tint(token("normal")))).toBeGreaterThanOrEqual(4.5);
  });
  it("보조 글자", () => {
    expect(ratio(token("muted"), token("sand"))).toBeGreaterThanOrEqual(4.5);
  });
});
