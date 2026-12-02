import { describe, expect, it } from "vitest";
import { courseGpx, gpxFileName } from "./gpx";

describe("GPX 내보내기", () => {
  const course = {
    name: "새별오름 둘레 코스 <A&B>",
    path: [
      [126.36, 33.36],
      [126.37, 33.36],
      [126.36, 33.36],
    ] as [number, number][],
    profile: [
      [0, 100],
      [1000, 150],
      [2000, 100],
    ] as [number, number][],
  };

  it("GPX 1.1 트랙: 점마다 위도·경도·높이, 이름은 XML 글로 바꿈", () => {
    const gpx = courseGpx(course, "https://x.app/courses/7");
    expect(gpx.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(gpx).toContain('<gpx version="1.1" creator="제주오름" xmlns="http://www.topografix.com/GPX/1/1">');
    expect(gpx.match(/<trkpt /g)).toHaveLength(3);
    expect(gpx).toContain('<trkpt lat="33.360000" lon="126.360000"><ele>100.0</ele></trkpt>');
    expect(gpx).toContain("<name>새별오름 둘레 코스 &lt;A&amp;B&gt;</name>");
    expect(gpx).toContain('<link href="https://x.app/courses/7">');
    // 가운데 점(약 930m 지점)은 높이 자료 사이를 이어서 약 146m
    const mid = gpx.split("\n").filter((l) => l.includes("<trkpt"))[1];
    expect(Number(mid.match(/<ele>([\d.]+)</)![1])).toBeGreaterThan(140);
  });

  it("높이 자료가 없으면 ele 없이", () => {
    expect(courseGpx({ ...course, profile: [] })).not.toContain("<ele>");
  });

  it("파일 이름: 못 쓰는 글자 빼고 빈칸은 _", () => {
    expect(gpxFileName('새별오름 둘레 코스 a/b:c*?"')).toBe("새별오름_둘레_코스_abc.gpx");
    expect(gpxFileName("///")).toBe("course.gpx");
  });
});
