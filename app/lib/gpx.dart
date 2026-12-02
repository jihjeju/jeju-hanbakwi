// GPX 내보내기: 코스 길(path)과 높이(profile)를 GPX 파일 글로 만듭니다. (웹 lib/gpx.ts 와 같은 결과)
// 가민 커넥트("코스 가져오기"), 애플워치용 러닝 앱 등은 GPX 의 트랙(trk)을 코스로 불러옵니다.
import 'models/course.dart' show Pt;
import 'route.dart';

String _xml(String text) => text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

/// 코스 → GPX 1.1 글. 점마다 높이(ele)는 출발부터 거리로 높이 자료에서 찾아 넣음
String courseGpx({required String name, required List<Pt> path, required List<Pt> profile, String url = ''}) {
  final cum = cumulative(path);
  final points = [
    for (var i = 0; i < path.length; i++)
      '      <trkpt lat="${path[i][1].toStringAsFixed(6)}" lon="${path[i][0].toStringAsFixed(6)}">'
          '${profile.isEmpty ? '' : '<ele>${elevationAt(profile, cum[i]).toStringAsFixed(1)}</ele>'}</trkpt>',
  ].join('\n');
  final n = _xml(name);
  final link = url.isEmpty ? '' : '\n    <link href="${_xml(url)}"><text>제주오름</text></link>';
  return '''<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="제주오름" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>$n</name>$link
  </metadata>
  <trk>
    <name>$n</name>
    <type>running</type>
    <trkseg>
$points
    </trkseg>
  </trk>
</gpx>
''';
}

/// 파일 이름: 코스 이름에서 파일에 못 쓰는 글자를 뺌
String gpxFileName(String name) {
  var n = name.replaceAll(RegExp(r'[\\/:*?"<>|]'), '').replaceAll(RegExp(r'\s+'), '_');
  if (n.length > 60) n = n.substring(0, 60);
  return '${n.isEmpty ? 'course' : n}.gpx';
}
