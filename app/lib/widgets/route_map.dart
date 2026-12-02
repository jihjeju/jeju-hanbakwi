import 'dart:math' as math;

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' hide Path; // 그리기용 Path(dart:ui)와 이름이 겹쳐서

import '../models/course.dart';
import '../route.dart';
import '../theme.dart';
import '../map_style.dart';
import 'course_map.dart' show Epsg3857NoRepeat, MapStyleButton, fitWhenSized, mapBackground, osmAttribution, osmTiles;

LatLng _ll(Pt p) => LatLng(p[1], p[0]);

/// 코스 상세 지도: 길을 경사도 색으로, 1km 표지, 500m 마다 진행 방향 화살표, 출발점,
/// 높이 그래프에서 가리킨 지점([hoverAt]). 계산은 route.dart(웹 route.ts 와 같음).
class RouteMap extends StatefulWidget {
  const RouteMap({super.key, required this.path, required this.profile, this.hoverAt});

  final List<Pt> path;
  final List<Pt> profile;
  final Pt? hoverAt;

  @override
  State<RouteMap> createState() => _RouteMapState();
}

class _RouteMapState extends State<RouteMap> {
  final MapController _map = MapController();

  @override
  void dispose() {
    _map.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final path = widget.path;
    if (path.length < 2) return const SizedBox.shrink();
    final line = [for (final p in path) _ll(p)];
    final fit = CameraFit.bounds(bounds: LatLngBounds.fromPoints(line), padding: const EdgeInsets.all(24), maxZoom: 16);
    return ValueListenableBuilder<MapStyle>(valueListenable: mapStyle, builder: (context, style, _) => _buildMap(style, line, fit));
  }

  Widget _buildMap(MapStyle style, List<LatLng> line, CameraFit fit) {
    final path = widget.path, profile = widget.profile, hoverAt = widget.hoverAt;
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        backgroundColor: mapBackground(style),
        // 지구를 되풀이해 그리지 않음 (이유는 course_map.dart 의 Epsg3857NoRepeat)
        crs: const Epsg3857NoRepeat(),
        // 처음엔 출발점, 지도 크기가 정해지면 코스 전체에 맞춰 옮김 (이유는 course_map.dart 의 fitWhenSized)
        initialCenter: line.first,
        initialZoom: 13,
        onMapReady: () => fitWhenSized(_map, fit, () => mounted),
        interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
      ),
      children: [
        osmTiles(style),
        PolylineLayer(
          polylines: [
            Polyline(points: line, color: Colors.white, strokeWidth: 10), // 흰 테두리
            for (final seg in gradeSegments(path, profile))
              Polyline(
                points: [for (final p in seg.coords) _ll(p)],
                color: toneColor(seg.tone),
                strokeWidth: 6,
                strokeCap: StrokeCap.round,
              ),
          ],
        ),
        MarkerLayer(
          markers: [
            // 진행 방향 화살표 — 갔다가 되돌아오는 구간도 방향을 알 수 있게
            for (final a in arrowMarks(path))
              Marker(
                point: _ll(a.at),
                width: 16,
                height: 16,
                child: IgnorePointer(
                  child: Transform.rotate(
                    angle: a.deg * math.pi / 180,
                    child: const CustomPaint(painter: ArrowPainter()),
                  ),
                ),
              ),
            for (final m in kmMarks(path))
              Marker(
                point: _ll(m.at),
                width: 38,
                height: 20,
                child: IgnorePointer(child: KmPin(km: m.km)),
              ),
            Marker(
              point: line.first,
              width: 90,
              height: 60, // 글자 크기를 키운 폰에서도 이름표가 잘리지 않게 넉넉히 (점은 아래 끝)
              alignment: Alignment.topCenter,
              child: IgnorePointer(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(6)),
                      child: const Text('출발 · 도착', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                    ),
                    const SizedBox(height: 2),
                    Container(
                      width: 16,
                      height: 16,
                      decoration: BoxDecoration(
                        color: AppColors.primaryDark,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 3),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (hoverAt != null)
              Marker(
                point: _ll(hoverAt),
                width: 22,
                height: 22,
                child: IgnorePointer(
                  child: Container(
                    decoration: BoxDecoration(
                      color: AppColors.ink,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 3),
                      boxShadow: [BoxShadow(color: AppColors.ink.withValues(alpha: 0.25), spreadRadius: 4)],
                    ),
                  ),
                ),
              ),
          ],
        ),
        MapStyleButton(style: style),
        osmAttribution,
      ],
    );
  }
}

/// 흰 화살표(진한 테두리). 위쪽(북)을 가리키게 그리고 Transform.rotate 로 돌립니다.
class ArrowPainter extends CustomPainter {
  const ArrowPainter();

  @override
  void paint(Canvas canvas, Size s) {
    final k = s.width / 16;
    final p = Path()
      ..moveTo(8 * k, 1.5 * k)
      ..lineTo(13.5 * k, 14 * k)
      ..lineTo(8 * k, 10.5 * k)
      ..lineTo(2.5 * k, 14 * k)
      ..close();
    canvas.drawPath(p, Paint()..color = Colors.white);
    canvas.drawPath(
      p,
      Paint()
        ..color = AppColors.ink
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.3 * k
        ..strokeJoin = StrokeJoin.round,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// "1km" 표지
class KmPin extends StatelessWidget {
  const KmPin({super.key, required this.km});
  final int km;

  @override
  Widget build(BuildContext context) {
    return Container(
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: AppColors.ink,
        borderRadius: BorderRadius.circular(AppRadius.pill),
        border: Border.all(color: Colors.white, width: 2),
      ),
      child: Text(
        '${km}km',
        style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w700),
      ),
    );
  }
}
