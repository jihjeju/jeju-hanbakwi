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

/// 기본 간격(m): 화살표끼리 / 화살표와 1km 표지·출발점. 지도에서는 화면 확대에 맞춰 arrowGaps 로 바꿔 넘김
const double arrowGapM = 150;
const double arrowMarkGapM = 80;

/// 지도 확대 정도(zoom)에서 화면 1px 이 땅에서 몇 m 인지 (웹 메르카토르, 256px 타일)
double metersPerPixel(double lat, double zoom) => 40075016.686 * math.cos(_rad(lat)) / math.pow(2, zoom + 8);

/// 코스를 width×height 지도에 꼭 맞췄을 때(가장자리 padding, 가장 크게는 maxZoom) 1px 이 몇 m 인지
double fitMetersPerPixel(List<Pt> path, double width, double height, {double padding = 24, double maxZoom = 16}) {
  if (path.length < 2 || width <= padding * 2 || height <= padding * 2) return metersPerPixel(33.4, maxZoom);
  final lngs = [for (final p in path) p[0]], lats = [for (final p in path) p[1]];
  final minLng = lngs.reduce(math.min), maxLng = lngs.reduce(math.max);
  final minLat = lats.reduce(math.min), maxLat = lats.reduce(math.max);
  final w = distanceM([minLng, minLat], [maxLng, minLat]), h = distanceM([minLng, minLat], [minLng, maxLat]);
  final fit = math.max(w / (width - padding * 2), h / (height - padding * 2));
  return math.max(fit, metersPerPixel((minLat + maxLat) / 2, maxZoom));
}

/// 화면에서 겹치지 않을 간격(m): 꺾쇠(16px)끼리 26px, 꺾쇠와 1km 표지(가로 38px)·출발점 30px 떨어지게 (웹과 같음)
({double arrowM, double markM}) arrowGaps(double mPerPx) => (arrowM: 26 * mPerPx, markM: 30 * mPerPx);

/// 진행 방향 화살표 자리·방향·색: every/2 지점부터 every 마다(그 자리 앞뒤 20m 로 방향).
/// 색(tone)은 그 자리의 경사 — 화살표를 길과 같은 경사 색으로 칠하기 위해. 높이 자료가 없으면 완만.
/// 갔다가 되돌아오는 길처럼 다른 화살표·1km 표지·출발점과 겹치는 자리면 길을 따라 100m, 200m 앞뒤로 옮겨 보고,
/// 그래도 겹치면 그 화살표는 뺍니다. (웹 route.ts 와 같은 규칙·같은 결과)
List<({Pt at, double deg, Tone tone})> arrowMarks(
  List<Pt> path, {
  double every = 500,
  List<Pt> profile = const [],
  ({double arrowM, double markM}) gaps = (arrowM: arrowGapM, markM: arrowMarkGapM),
}) {
  final cum = cumulative(path);
  final total = cum.isEmpty ? 0.0 : cum.last;
  final out = <({Pt at, double deg, Tone tone})>[];
  final marks = <Pt>[if (path.isNotEmpty) path.first, for (final m in kmMarks(path)) m.at];
  final taken = <Pt>[]; // 이미 놓은 화살표
  bool free(Pt p) =>
      taken.every((q) => distanceM(p, q) >= gaps.arrowM) && marks.every((q) => distanceM(p, q) >= gaps.markM);
  for (var base = every / 2; base < total - 20; base += every) {
    double? d;
    for (final o in const [0, 100, -100, 200, -200]) {
      final x = base + o;
      if (x > 20 && x < total - 20 && free(pointAt(path, x, cum))) {
        d = x;
        break;
      }
    }
    if (d == null) continue; // 둘레 어디에 두어도 겹치면 뺌
    final at = pointAt(path, d, cum);
    taken.add(at);
    out.add((
      at: at,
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
