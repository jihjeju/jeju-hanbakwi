import { describe, expect, it } from "vitest";
import { THEME_INIT_SCRIPT, THEME_KEY, parseTheme, resolveTheme } from "./theme";

describe("다크 모드", () => {
  it("저장한 글: light·dark 만, 나머지는 고른 적 없음(null)", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme(null)).toBeNull();
    expect(parseTheme("blue")).toBeNull();
  });

  it("고른 것이 기기 설정보다 먼저, 고른 적 없으면 기기 설정", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
  });

  it("처음 그릴 때 쓰는 코드도 같은 저장 이름을 읽음", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_KEY);
    expect(THEME_INIT_SCRIPT).toContain("prefers-color-scheme: dark");
  });
});
