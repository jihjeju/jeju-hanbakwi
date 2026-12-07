import { describe, expect, it } from "vitest";
import { changedFields, checkOreumForm, formValuesOf, OUTSIDE_JEJU } from "./oreumForm";
import type { AdminOreum } from "./types";

const saebyeol: AdminOreum = {
  id: 2, osm_id: "node/2", name: "새별오름", name_en: null, lat: 33.366, lng: 126.357, ele: 519, kind: "peak",
  image_url: null, image_credit: null, image_source_url: null, hidden: false, source: "osm",
};
const valid = { ...formValuesOf(), name: "새오름", lat: "33.4", lng: "126.5" };

describe("관리자 오름 입력 검사", () => {
  it("필수 칸: 이름 · 위도 · 경도", () => {
    expect(checkOreumForm({ ...valid, name: "   " }).error).toBe("이름을 적어 주세요.");
    expect(checkOreumForm({ ...valid, lat: "" }).error).toBe("위도를 적어 주세요.");
    expect(checkOreumForm({ ...valid, lng: "abc" }).error).toContain("숫자로");
  });

  it("제주 밖 좌표는 안내 문구", () => {
    expect(checkOreumForm({ ...valid, lat: "37.55", lng: "126.99" }).error).toBe(OUTSIDE_JEJU);
    expect(checkOreumForm({ ...valid, lng: "127.5" }).error).toBe(OUTSIDE_JEJU);
  });

  it("높이 · 사진 주소 · 이름 길이", () => {
    expect(checkOreumForm({ ...valid, ele: "3000" }).error).toContain("0~2000m");
    expect(checkOreumForm({ ...valid, image_url: "http://x.jpg" }).error).toContain("https://");
    expect(checkOreumForm({ ...valid, name: "가".repeat(41) }).error).toContain("40자");
  });

  it("맞으면 서버 모양: 빈 선택 칸은 null, 숫자는 숫자로", () => {
    const res = checkOreumForm({ ...valid, name: " 새오름 ", ele: "300.4" });
    expect(res.error).toBeUndefined();
    expect("input" in res && res.input).toMatchObject({ name: "새오름", lat: 33.4, lng: 126.5, ele: 300, name_en: null, kind: "peak" });
  });

  it("수정은 바뀐 칸만", () => {
    const res = checkOreumForm({ ...formValuesOf(saebyeol), name_en: "Saebyeol Oreum" });
    if (!("input" in res) || !res.input) throw new Error("검사 실패");
    expect(changedFields(saebyeol, res.input)).toEqual({ name_en: "Saebyeol Oreum" });
    const same = checkOreumForm(formValuesOf(saebyeol));
    if (!("input" in same) || !same.input) throw new Error("검사 실패");
    expect(changedFields(saebyeol, same.input)).toEqual({});
  });
});
