// 코스 길 계산 (순수 함수 — 화면 없이 테스트: test/route_test.dart). 웹 web/src/lib/route.ts 와 같은 규칙입니다.
// 길(path)은 [경도, 위도] 목록, 높이(profile)는 [출발부터 거리 m, 높이 m] 목록(100m 간격).

import 'dart:math' as math;

import 'format.dart' show Tone;
import 'models/course.dart';

double _rad(double d) => d * math.pi / 180;

/// 두 점 사이 거리(m). 지구를 공으로 보는 하버사인 공식
double distanceM(Pt a, Pt b) {
  final h = math.pow(math.sin(_rad(b[1] - a[1]) / 2), 2) +
      math.cos(_rad(a[1])) * math.cos(_rad(b[1])) * math.pow(math.sin(_rad(b[0] - a[0]) / 2), 2);
  return 2 * 6371000 * math.asin(math.sqrt(h));
}

/// 각 점까지 출발부터 걸은 거리(m)
List<double> cumulative(List<Pt> path) {
  final out = <double>[0];
  for (var i = 1; i < path.length; i++) {
    out.add(out[i - 1] + distanceM(path[i - 1], path[i]));
  }
  return out;
}

/// 출발부터 d 미터 지점의 자리. 길 밖은 처음·끝 점.
Pt pointAt(List<Pt> path, double d, [List<double>? cum]) {
  if (path.isEmpty) return [0, 0];
  final c = cum ?? cumulative(path);
  if (d <= 0) return path.first;
  if (d >= c.last) return path.last;
  var i = 1;
  while (c[i] < d) {
    i++;
  }
  final seg = (c[i] - c[i - 1]) == 0 ? 1 : c[i] - c[i - 1];
  final t = (d - c[i - 1]) / seg;
  final a = path[i - 1], b = path[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/// d 미터 지점의 경사(%). 오르막 +, 내리막 −
double gradeAt(List<Pt> profile, double d) {
  if (profile.length < 2) return 0;
  var i = 1;
  while (i < profile.length - 1 && profile[i][0] < d) {
    i++;
  }
  final d0 = profile[i - 1][0], e0 = profile[i - 1][1], d1 = profile[i][0], e1 = profile[i][1];
  return d1 > d0 ? (e1 - e0) / (d1 - d0) * 100 : 0;
}

/// d 미터 지점의 높이(m) — 앞뒤 높이 사이를 곧게 이어서
double elevationAt(List<Pt> profile, double d) {
  if (profile.isEmpty) return 0;
  if (d <= profile.first[0]) return profile.first[1];
  for (var i = 1; i < profile.length; i++) {
    final d1 = profile[i][0], e1 = profile[i][1];
    if (d <= d1) {
      final d0 = profile[i - 1][0], e0 = profile[i - 1][1];
      return e0 + (e1 - e0) * (d - d0) / ((d1 - d0) == 0 ? 1 : d1 - d0);
    }
  }
  return profile.last[1];
}

/// 경사 색: 5% 미만 완만 · 5~10% 보통 · 10% 이상 가파름 (오르막·내리막 같은 기준)
Tone gradeTone(double grade) {
  final g = grade.abs();
  return g >= 10 ? Tone.hard : (g >= 5 ? Tone.normal : Tone.easy);
}

const gradeLegend = [
  (tone: Tone.easy, label: '완만 (5% 미만)'),
  (tone: Tone.normal, label: '보통 (5~10%)'),
  (tone: Tone.hard, label: '가파름 (10% 이상)'),
];

typedef GradeSegment = ({Tone tone, List<Pt> coords});

/// 길을 경사 색이 같은 구간들로 나눕니다(높이 구간 경계마다 끊고, 이웃 구간 색이 같으면 합침).
List<GradeSegment> gradeSegments(List<Pt> path, List<Pt> profile) {
  if (path.length < 2) return [];
  if (profile.length < 2) return [(tone: Tone.easy, coords: path)];
  final cum = cumulative(path);
  final total = cum.last;
  final out = <GradeSegment>[];
  for (var k = 1; k < profile.length; k++) {
    final from = math.min(profile[k - 1][0], total);
    final to = k == profile.length - 1 ? total : math.min(profile[k][0], total);
    if (to <= from) continue;
    final tone = gradeTone(gradeAt(profile, (from + to) / 2));
    final coords = <Pt>[pointAt(path, from, cum)];
    for (var i = 0; i < path.length; i++) {
      if (cum[i] > from && cum[i] < to) coords.add(path[i]);
    }
    coords.add(pointAt(path, to, cum));
    if (out.isNotEmpty && out.last.tone == tone) {
      out.last.coords.addAll(coords.skip(1));
    } else {
      out.add((tone: tone, coords: coords));
    }
  }
  return out;
}

/// 1km 마다 표지 자리 (끝 점과 겹치는 마지막 km 는 뺌)
List<({int km, Pt at})> kmMarks(List<Pt> path) {
  final cum = cumulative(path);
  final total = cum.isEmpty ? 0.0 : cum.last;
  return [
    for (var km = 1; km * 1000 < total - 50; km++) (km: km, at: pointAt(path, km * 1000.0, cum)),
  ];
}

/// a 에서 b 로 가는 방향(도, 북쪽 0 · 동쪽 90). 위도에 따라 줄어드는 경도를 고쳐 지도에서 보이는 방향과 맞춤.
double bearing(Pt a, Pt b) {
  final k = math.cos(_rad((a[1] + b[1]) / 2));
  final deg = math.atan2((b[0] - a[0]) * k, b[1] - a[1]) * 180 / math.pi;
  return (deg + 360) % 360;
}

/// 진행 방향 화살표 자리·방향·색: every/2 지점부터 every 마다(그 자리 앞뒤 20m 로 방향).
/// 색(tone)은 그 자리의 경사 — 화살표를 길과 같은 경사 색으로 칠하기 위해. 높이 자료가 없으면 완만. (웹 route.ts 와 같음)
List<({Pt at, double deg, Tone tone})> arrowMarks(List<Pt> path, {double every = 500, List<Pt> profile = const []}) {
  final cum = cumulative(path);
  final total = cum.isEmpty ? 0.0 : cum.last;
  final out = <({Pt at, double deg, Tone tone})>[];
  for (var d = every / 2; d < total - 20; d += every) {
    out.add((
      at: pointAt(path, d, cum),
      deg: bearing(pointAt(path, d - 20, cum), pointAt(path, d + 20, cum)),
      tone: profile.length >= 2 ? gradeTone(gradeAt(profile, d)) : Tone.easy,
    ));
  }
  return out;
}

/// 코스 모양 그림: 길(shape)과 지나는 오름을 size×size 칸 안 좌표로 (북쪽 위, 실제 비율, 가운데).
/// 오름도 칸 밖으로 나가지 않게 범위에 함께 넣습니다. 점이 2개보다 적으면 null.
({List<(double, double)> line, List<({String name, double x, double y})> oreums})? shapeDrawing(
  List<Pt> shape, {
  double size = 100,
  double pad = 12,
  List<ViaOreum> oreums = const [],
}) {
  if (shape.length < 2) return null;
  final lat0 = shape.map((p) => p[1]).reduce((a, b) => a + b) / shape.length;
  final k = math.cos(_rad(lat0));
  final xs = [for (final p in shape) p[0] * k, for (final o in oreums) o.lng * k];
  final ys = [for (final p in shape) -p[1], for (final o in oreums) -o.lat];
  final minX = xs.reduce(math.min), maxX = xs.reduce(math.max);
  final minY = ys.reduce(math.min), maxY = ys.reduce(math.max);
  var span = math.max(maxX - minX, maxY - minY);
  if (span == 0) span = 1;
  final scale = (size - pad * 2) / span;
  final offX = (size - (maxX - minX) * scale) / 2;
  final offY = (size - (maxY - minY) * scale) / 2;
  (double, double) at(double x, double y) => (offX + (x - minX) * scale, offY + (y - minY) * scale);
  return (
    line: [for (var i = 0; i < shape.length; i++) at(xs[i], ys[i])],
    oreums: [
      for (var j = 0; j < oreums.length; j++)
        (name: oreums[j].name, x: at(xs[shape.length + j], ys[shape.length + j]).$1, y: at(xs[shape.length + j], ys[shape.length + j]).$2),
    ],
  );
}
