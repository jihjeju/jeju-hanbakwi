import { describe, expect, it } from "vitest";
import { THEME_INIT_SCRIPT, THEME_KEY, parseTheme, resolveTheme } from "./theme";

describe("다크 모드", () => {
  it("저장한 글: light·dark 만, 나머지는 고른 적 없음(null)", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme(null)).toBeNull();
    expect(parseTheme("blue")).toBeNull();
  });

  it("고른 것이 있으면 그것, 고른 적 없으면 밝게 (기기 다크 설정은 따르지 않음)", () => {
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme("dark")).toBe("dark");
    expect(resolveTheme(null)).toBe("light");
  });

  it("처음 그릴 때 쓰는 코드도 같은 저장 이름을 읽음", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_KEY);
    expect(THEME_INIT_SCRIPT).not.toContain("prefers-color-scheme");
  });
});
