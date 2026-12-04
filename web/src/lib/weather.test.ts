import { describe, expect, it } from "vitest";
import { RUN_LEVEL, formatRain, formatTemp, formatWind, hourLabel, jejuNow, sunLine } from "./weather";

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

describe("일출·일몰 한 줄", () => {
  const sun = { sunrise: "2026-12-03T07:22", sunset: "2026-12-03T17:32" };

  it("제주 시각은 기기 시간대와 상관없이 UTC+9", () => {
    expect(jejuNow(new Date("2026-12-03T06:20:45Z"))).toBe("2026-12-03T15:20");
    expect(jejuNow(new Date("2026-12-03T15:30:00Z"))).toBe("2026-12-04T00:30");
  });

  it("해 지기 전: 예상 시간을 빼고 출발 시각", () => {
    expect(sunLine(sun, 52, "2026-12-03T14:00")).toEqual({
      text: "일몰 17:32 · 이 코스는 예상 시간으로 16:40 전에 출발하세요",
      dark: false,
    });
  });

  it("출발 시각이 지났으면 불빛 안내", () => {
    expect(sunLine(sun, 52, "2026-12-03T16:50")?.text).toBe("일몰 17:32 · 지금 출발하면 해가 진 뒤에 끝나요 — 불빛을 챙기세요");
  });

  it("해가 졌거나 뜨기 전", () => {
    expect(sunLine(sun, 52, "2026-12-03T17:32")).toEqual({ text: "일몰 17:32 · 해가 졌어요 — 밝은 옷·불빛을 챙기세요", dark: true });
    expect(sunLine(sun, 52, "2026-12-04T00:10")?.dark).toBe(true); // 자정 넘어 어제 자료여도 "해가 졌어요"
    expect(sunLine(sun, 52, "2026-12-03T06:00")?.text).toContain("일출 07:22");
  });

  it("아주 긴 코스는 출발 시각이 해 뜨기 전이라 지금 출발해도 늦음", () => {
    expect(sunLine(sun, 700, "2026-12-03T08:00")?.dark).toBe(true);
  });

  it("해 자료가 없으면 줄을 숨김", () => {
    expect(sunLine(null, 52, "2026-12-03T14:00")).toBeNull();
    expect(sunLine(undefined, 52, "2026-12-03T14:00")).toBeNull();
  });
});
