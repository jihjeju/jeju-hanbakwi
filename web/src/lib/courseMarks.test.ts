import { describe, expect, it } from "vitest";
import {
  EMPTY_MARKS,
  favCookieValue,
  hasRun,
  myCoursesHref,
  parseFavCookie,
  parseIds,
  previewList,
  parseMarks,
  shareData,
  siteShareData,
  toggleId,
} from "./courseMarks";

describe("내 코스 표시 (즐겨찾기·완주한 코스)", () => {
  it("완주했나: 완주 목록에 있는 코스만 (즐겨찾기만 한 코스는 아님)", () => {
    const marks = { fav: [1, 2], ran: [2, 9] };
    expect(hasRun(marks, 9)).toBe(true);
    expect(hasRun(marks, 2)).toBe(true);
    expect(hasRun(marks, 1)).toBe(false);
    expect(hasRun(EMPTY_MARKS, 9)).toBe(false);
  });

  it("누르면 넣고, 다시 누르면 뺌 (새것이 맨 앞)", () => {
    expect(toggleId([], 3)).toEqual([3]);
    expect(toggleId([3], 5)).toEqual([5, 3]);
    expect(toggleId([5, 3], 3)).toEqual([5]);
  });

  it("저장한 글 읽기: 깨진 값·이상한 번호는 버림", () => {
    expect(parseMarks('{"fav":[1,2],"ran":[2]}')).toEqual({ fav: [1, 2], ran: [2] });
    expect(parseMarks(null)).toBe(EMPTY_MARKS);
    expect(parseMarks("{oops")).toBe(EMPTY_MARKS);
    expect(parseMarks('{"fav":[1,1,"x",-2,3.5],"ran":"no"}')).toEqual({ fav: [1], ran: [] });
  });

  it("내 코스 주소와 주소 읽기", () => {
    expect(myCoursesHref({ fav: [3, 1], ran: [1, 7] })).toBe("/mine?ids=3,1,7");
    expect(myCoursesHref(EMPTY_MARKS)).toBe("/mine");
    expect(parseIds("3, 1,x,0,7")).toEqual([3, 1, 7]);
    expect(parseIds(undefined)).toEqual([]);
  });

  it("공유 글: 코스 이름·거리·시간·난이도 + 상세 주소", () => {
    const s = shareData({ id: 7, name: "새별오름 둘레 코스", distance_m: 4820, minutes: 36, difficulty: "보통" }, "https://x.app/");
    expect(s.title).toBe("새별오름 둘레 코스 | 제주오름");
    expect(s.text).toBe("새별오름 둘레 코스 · 4.8km · 36분 · 보통");
    expect(s.url).toBe("https://x.app/courses/7");
  });
});

describe("즐겨찾기 쿠키", () => {
  it("번호를 작은 순으로 점으로 잇고, 다시 읽으면 같은 번호", () => {
    expect(favCookieValue([12, 3, 12, 40])).toBe("3.12.40");
    expect(parseFavCookie("3.12.40")).toEqual([3, 12, 40]);
    expect(favCookieValue([])).toBe("");
  });

  it("이상한 값은 버림", () => {
    expect(parseFavCookie(undefined)).toEqual([]);
    expect(parseFavCookie("3.x.-1.7")).toEqual([3, 7]);
  });
});

describe("서비스 알리기 글", () => {
  it("첫 화면 주소와 서비스 소개 (끝의 / 는 하나만)", () => {
    const d = siteShareData("https://example.com/");
    expect(d.url).toBe("https://example.com/");
    expect(d.title).toBe("제주오름");
    expect(d.text).toContain("러닝 코스");
  });
});

describe("previewList (내 코스 5개 + 더보기)", () => {
  const seven = [1, 2, 3, 4, 5, 6, 7];
  it("5개 넘으면 앞 5개만, 나머지 개수", () => {
    expect(previewList(seven, false)).toEqual({ shown: [1, 2, 3, 4, 5], hidden: 2 });
  });
  it("펼치면 전부, 5개 이하면 그대로", () => {
    expect(previewList(seven, true)).toEqual({ shown: seven, hidden: 0 });
    expect(previewList([1, 2, 3, 4, 5], false)).toEqual({ shown: [1, 2, 3, 4, 5], hidden: 0 });
  });
});
