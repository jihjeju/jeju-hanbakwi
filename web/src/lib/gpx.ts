// GPX 내보내기: 코스 길(path)과 높이(profile)를 GPX 파일 글로 만듭니다.
// 가민 커넥트("코스 가져오기"), 애플워치용 러닝 앱 등은 GPX 의 트랙(trk)을 코스로 불러옵니다. 순수 함수(gpx.test.ts).
import { cumulative, elevationAt, type LngLat } from "./route";

/** XML 에 넣을 글: & < > " ' 를 바꿈 */
function xml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

/** 코스 → GPX 1.1 글. 점마다 높이(ele)는 출발부터 거리로 높이 자료에서 찾아 넣음 */
export function courseGpx(c: { name: string; path: LngLat[]; profile: [number, number][] }, url = ""): string {
  const cum = cumulative(c.path);
  const points = c.path
    .map(([lng, lat], i) => {
      const ele = c.profile.length ? `<ele>${elevationAt(c.profile, cum[i]).toFixed(1)}</ele>` : "";
      return `      <trkpt lat="${lat.toFixed(6)}" lon="${lng.toFixed(6)}">${ele}</trkpt>`;
    })
    .join("\n");
  const name = xml(c.name);
  const link = url ? `\n    <link href="${xml(url)}"><text>제주오름</text></link>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="제주오름" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${name}</name>${link}
  </metadata>
  <trk>
    <name>${name}</name>
    <type>running</type>
    <trkseg>
${points}
    </trkseg>
  </trk>
</gpx>
`;
}

/** 내려받을 파일 이름: 코스 이름에서 파일에 못 쓰는 글자를 뺌 */
export function gpxFileName(name: string): string {
  return `${name.replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "_").slice(0, 60) || "course"}.gpx`;
}
