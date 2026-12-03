import { describe, expect, it } from "vitest";
import { NEARBY_KIND, formatNearbyDistance, nearbyPinHtml } from "./nearby";

describe("출발점 근처 글과 지도 표지", () => {
  it("거리: 1km 아래는 m, 걸어서 몇 분(최소 1분)", () => {
    expect(formatNearbyDistance(85)).toBe("85m · 걸어서 1분");
    expect(formatNearbyDistance(430)).toBe("430m · 걸어서 6분");
    expect(formatNearbyDistance(1000)).toBe("1.0km · 걸어서 14분");
    expect(formatNearbyDistance(10)).toBe("10m · 걸어서 1분");
  });

  it("종류마다 이름이 있음", () => {
    expect(NEARBY_KIND.parking.label).toBe("주차장");
    expect(NEARBY_KIND.toilet.label).toBe("화장실");
    expect(NEARBY_KIND.bus_stop.label).toBe("버스 정류장");
  });

  it("지도 표지: 종류마다 다른 글자, 준 색으로 칠함, 가운데가 기준점", () => {
    const p = nearbyPinHtml("parking", "#3a8fc7");
    expect(p.html).toContain(">P</text>");
    expect(p.html).toContain('fill="#3a8fc7"');
    expect(p.anchor).toEqual([10, 10]);
    expect(nearbyPinHtml("toilet", "#000").html).toContain(">WC</text>");
    expect(nearbyPinHtml("bus_stop", "#000").html).not.toContain("<text");
  });
});
