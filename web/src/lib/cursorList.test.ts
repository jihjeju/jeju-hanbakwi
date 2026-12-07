import { describe, expect, it } from "vitest";
import { appendPage, canLoadMore, emptyCursorState, replaceItem } from "./cursorList";

type Row = { id: number; name: string };
const idOf = (r: Row) => r.id;
const rows = (...ids: number[]) => ids.map((id) => ({ id, name: `오름${id}` }));

describe("커서로 나눠 받는 목록", () => {
  it("첫 묶음 → 이어 붙이기 → 끝(null)이면 더 보기 숨김", () => {
    let s = emptyCursorState<Row>("q=");
    expect(canLoadMore(s, false)).toBe(false); // 받기 전
    s = appendPage(s, "q=", { items: rows(1, 2), next_cursor: "2" }, idOf, true);
    expect(s.nextCursor).toBe("2");
    expect(canLoadMore(s, false)).toBe(true);
    expect(canLoadMore(s, true)).toBe(false); // 받는 중에는 숨김(두 번 누르기 막기)
    s = appendPage(s, "q=", { items: rows(3), next_cursor: null }, idOf, false);
    expect(s.items.map(idOf)).toEqual([1, 2, 3]);
    expect(canLoadMore(s, false)).toBe(false);
  });

  it("같은 묶음이 두 번 와도 겹치지 않음", () => {
    let s = appendPage(emptyCursorState<Row>("k"), "k", { items: rows(1, 2), next_cursor: "2" }, idOf, true);
    const second = { items: rows(3, 4), next_cursor: "4" };
    s = appendPage(s, "k", second, idOf, false);
    s = appendPage(s, "k", second, idOf, false);
    expect(s.items.map(idOf)).toEqual([1, 2, 3, 4]);
  });

  it("검색어가 바뀐 뒤 늦게 온 옛 응답은 버림", () => {
    const s = emptyCursorState<Row>("q=새별");
    expect(appendPage(s, "q=다랑쉬", { items: rows(9), next_cursor: null }, idOf, true)).toBe(s);
  });

  it("다시 받기(first)는 앞 목록을 버리고 처음부터", () => {
    let s = appendPage(emptyCursorState<Row>("k"), "k", { items: rows(1, 2), next_cursor: "2" }, idOf, true);
    s = appendPage(s, "k", { items: rows(5), next_cursor: null }, idOf, true);
    expect(s.items.map(idOf)).toEqual([5]);
  });

  it("한 줄 바꾸기는 자리를 지킴", () => {
    let s = appendPage(emptyCursorState<Row>("k"), "k", { items: rows(1, 2, 3), next_cursor: null }, idOf, true);
    s = replaceItem(s, { id: 2, name: "바뀜" }, idOf);
    expect(s.items.map((r) => r.name)).toEqual(["오름1", "바뀜", "오름3"]);
  });
});
