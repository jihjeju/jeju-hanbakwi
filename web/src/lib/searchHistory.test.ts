import { describe, expect, it } from "vitest";
import { HISTORY_MAX, addSearch, parseHistory, removeSearch, searchBoxText } from "./searchHistory";

describe("최근 검색어", () => {
  it("새 검색어는 맨 앞, 같은 말은 한 번만, 빈 글은 무시, 최대 5개", () => {
    let h: string[] = [];
    h = addSearch(h, " 새별오름 ");
    h = addSearch(h, "산방산");
    h = addSearch(h, "새별오름");
    expect(h).toEqual(["새별오름", "산방산"]);
    expect(addSearch(h, "   ")).toBe(h);
    for (const q of ["a", "b", "c", "d", "e"]) h = addSearch(h, q);
    expect(h).toHaveLength(HISTORY_MAX);
    expect(h[0]).toBe("e");
  });

  it("하나 지우기", () => {
    expect(removeSearch(["새별오름", "산방산"], "새별오름")).toEqual(["산방산"]);
  });

  it("저장한 글 읽기: 깨진 값은 빈 기록", () => {
    expect(parseHistory('["새별오름","산방산"]')).toEqual(["새별오름", "산방산"]);
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("{oops")).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
    expect(parseHistory('["새별", 3, ""]')).toEqual(["새별"]);
  });

  it("검색 칸 글: 코스 찾기 화면은 주소 그대로, 상세 화면은 마지막 검색어를 남김", () => {
    expect(searchBoxText("/", "새별", "산방산")).toBe("새별");
    expect(searchBoxText("/", "", "산방산")).toBe(""); // 전체 목록이면 빈 칸
    expect(searchBoxText("/courses/3", "", "새별")).toBe("새별");
    expect(searchBoxText("/about", "", "")).toBe("");
  });
});
