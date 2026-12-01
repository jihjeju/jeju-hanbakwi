import { describe, expect, it } from "vitest";
import { buildQuery } from "./format";

describe("buildQuery", () => {
  it("값이 있는 항목만 쿼리로 만든다", () => {
    expect(buildQuery({ band: "3-5", sort: "", difficulty: undefined, size: 60 })).toBe("?band=3-5&size=60");
  });
  it("값이 하나도 없으면 빈 문자열", () => {
    expect(buildQuery({ band: "", sort: undefined })).toBe("");
  });
  it("한글은 인코딩한다", () => {
    expect(buildQuery({ difficulty: "쉬움" })).toBe("?difficulty=%EC%89%AC%EC%9B%80");
  });
});
