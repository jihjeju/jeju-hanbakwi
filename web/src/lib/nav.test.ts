import { describe, expect, it } from "vitest";
import { TAB_ITEMS } from "./brand";
import { activeNav } from "./nav";

describe("메뉴 강조", () => {
  it("코스 찾기는 첫 화면과 코스 상세에서 강조", () => {
    expect(activeNav("/")).toBe("/");
    expect(activeNav("/courses/12")).toBe("/");
  });

  it("다른 메뉴는 주소가 같을 때만 (끝의 / 는 무시)", () => {
    expect(activeNav("/artrun")).toBe("/artrun");
    expect(activeNav("/chat/")).toBe("/chat");
    expect(activeNav("/mine")).toBe("/mine");
    expect(activeNav("/about")).toBe("/about");
  });

  it("메뉴에 없는 주소는 아무것도 강조하지 않음", () => {
    expect(activeNav("/offline")).toBeNull();
    expect(activeNav("/courses")).toBeNull();
    expect(activeNav("/artrunner")).toBeNull();
  });

  it("아래 탭 줄은 앱과 같은 순서", () => {
    expect(TAB_ITEMS.map((t) => t.label)).toEqual(["코스 찾기", "아트런", "코치", "내 코스", "기준 안내"]);
  });
});
