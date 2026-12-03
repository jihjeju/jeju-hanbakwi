import { describe, expect, it } from "vitest";
import { RUN_LEVEL, formatRain, formatTemp, formatWind, hourLabel } from "./weather";

describe("오늘 달리기 날씨 글", () => {
  it("시각: 16시, 자정은 내일 0시", () => {
    expect(hourLabel("2026-12-03T16:00")).toBe("16시");
    expect(hourLabel("2026-12-04T00:00")).toBe("내일 0시");
    expect(hourLabel("2026-12-04T03:00")).toBe("3시");
  });

  it("온도는 반올림, 모르면 -", () => {
    expect(formatTemp(12.5)).toBe("13°");
    expect(formatTemp(-0.4)).toBe("0°");
    expect(formatTemp(null)).toBe("-");
  });

  it("바람: 돌풍이 3m 넘게 셀 때만 함께", () => {
    expect(formatWind(6.2, 11)).toBe("초속 6m (돌풍 11m)");
    expect(formatWind(6.2, 8)).toBe("초속 6m");
    expect(formatWind(null, 8)).toBe("-");
  });

  it("강수 확률과 판단 배지", () => {
    expect(formatRain(30)).toBe("30%");
    expect(formatRain(null)).toBe("-");
    expect(RUN_LEVEL.bad.label).toBe("오늘은 쉬어요");
    expect(RUN_LEVEL.caution.tone).toBe("normal");
  });
});
