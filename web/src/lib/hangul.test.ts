import { describe, expect, it } from "vitest";
import { chosung, findMatch, splitByMatch, suggest, withGwa } from "./hangul";

describe("chosung", () => {
  it("한글은 초성만, 다른 글자는 그대로", () => {
    expect(chosung("새별오름")).toBe("ㅅㅂㅇㄹ");
    expect(chosung("까치 A1")).toBe("ㄲㅊ A1");
  });
});

describe("findMatch", () => {
  it("같은 글자", () => {
    expect(findMatch("새별오름", "새별")).toEqual([0, 2]);
    expect(findMatch("아끈다랑쉬", "다랑")).toEqual([2, 4]);
  });
  it("초성만", () => {
    expect(findMatch("새별오름", "ㅅㅂ")).toEqual([0, 2]);
    expect(findMatch("다랑쉬오름", "ㄹㅅ")).toEqual([1, 3]);
  });
  it("초성과 글자 섞기", () => {
    expect(findMatch("새별오름", "새ㅂ")).toEqual([0, 2]);
  });
  it("마지막 글자를 쓰는 중(받침 전)", () => {
    expect(findMatch("새별오름", "새벼")).toEqual([0, 2]);
    expect(findMatch("새별오름", "벼오")).toBeNull(); // 쓰는 중은 마지막 글자만
  });
  it("안 맞으면 null, 빈 검색어도 null", () => {
    expect(findMatch("새별오름", "다랑")).toBeNull();
    expect(findMatch("새별오름", "  ")).toBeNull();
  });
});

describe("suggest", () => {
  const names = ["아끈다랑쉬", "다랑쉬오름", "새별오름", "누운오름", "다래오름", "다랑쉬오름", "노꼬메오름", "따라비오름"];

  it("앞에서 맞는 이름 먼저, 최대 limit 개, 같은 이름은 한 번", () => {
    expect(suggest(names, "다랑").map((s) => s.name)).toEqual(["다랑쉬오름", "아끈다랑쉬"]);
    expect(suggest(names, "ㄷㄹ").map((s) => s.name)).toEqual(["다래오름", "다랑쉬오름", "아끈다랑쉬"]);
    expect(suggest(names, "오름", 3)).toHaveLength(3);
  });

  it("맞은 자리로 세 조각", () => {
    const [s] = suggest(names, "ㅅㅂ");
    expect(splitByMatch(s.name, s.match)).toEqual(["", "새별", "오름"]);
    expect(splitByMatch("아끈다랑쉬", [2, 4])).toEqual(["아끈", "다랑", "쉬"]);
  });
});

describe("withGwa", () => {
  it("받침이 있으면 과, 없으면 와", () => {
    expect(withGwa("새별오름 둘레길")).toBe("새별오름 둘레길과");
    expect(withGwa("사라봉 코스")).toBe("사라봉 코스와");
  });
  it("한글로 끝나지 않으면 과(와)", () => {
    expect(withGwa("코스 A")).toBe("코스 A과(와)");
  });
});
