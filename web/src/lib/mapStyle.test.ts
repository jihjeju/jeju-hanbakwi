import { describe, expect, it } from "vitest";
import { coursePinHtml, mapStyleClass, parseMapStyle, toggleLabel } from "./mapStyle";

describe("지도 모양", () => {
  it("저장한 값 읽기: 모르는 값은 그림 지도", () => {
    expect(parseMapStyle("basic")).toBe("basic");
    expect(parseMapStyle("illust")).toBe("illust");
    expect(parseMapStyle(null)).toBe("illust");
    expect(parseMapStyle("x")).toBe("illust");
  });

  it("버튼 글과 지도 상자 클래스", () => {
    expect(toggleLabel("illust")).toBe("기본 지도로");
    expect(toggleLabel("basic")).toBe("그림 지도로");
    expect(mapStyleClass("illust")).toBe("map-illust");
    expect(mapStyleClass("basic")).toBe("map-basic");
  });

  it("번호 표지: 그림 지도는 오름 모양, 기본은 동그라미", () => {
    const hill = coursePinHtml(3, "#2e9e5b", "illust");
    expect(hill.html).toContain("course-pin--hill");
    expect(hill.html).toContain('fill="#2e9e5b"');
    expect(hill.html).toContain("<b>3</b>");
    expect(hill.size).toEqual([40, 34]);
    const dot = coursePinHtml(3, "#2e9e5b", "basic");
    expect(dot.html).not.toContain("course-pin--hill");
    expect(dot.html).toContain(">3</span>");
  });
});
