import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PWA_COLORS, PWA_ICONS, buildManifest, findIcon } from "./pwa";

describe("홈 화면 설치(PWA)", () => {
  const m = buildManifest();

  it("설치 조건: 이름·짧은 이름·시작 주소·standalone·192/512 아이콘", () => {
    expect(m.name).toContain("제주오름");
    expect(m.short_name).toBe("제주오름");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    const sizes = (m.icons ?? []).map((i) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
  });

  it("maskable 아이콘이 하나 있고, 아이콘 주소는 모두 /icons/ 아래", () => {
    expect((m.icons ?? []).filter((i) => i.purpose === "maskable")).toHaveLength(1);
    for (const i of m.icons ?? []) expect(i.src).toMatch(/^\/icons\/[\w-]+\.png$/);
  });

  it("아이콘 이름으로 찾기 (없는 이름은 undefined)", () => {
    expect(findIcon("icon-192.png")?.size).toBe(192);
    expect(findIcon("nope.png")).toBeUndefined();
    expect(new Set(PWA_ICONS.map((i) => i.name)).size).toBe(PWA_ICONS.length);
  });

  it("색은 globals.css 토큰과 같은 값", () => {
    const css = readFileSync(path.resolve(import.meta.dirname, "../app/globals.css"), "utf8");
    const token = (name: string) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toLowerCase();
    expect(token("primary")).toBe(PWA_COLORS.primary);
    expect(token("sand")).toBe(PWA_COLORS.sand);
  });
});
