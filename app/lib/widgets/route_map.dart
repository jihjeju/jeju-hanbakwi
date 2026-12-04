import 'dart:math' as math;

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' hide Path; // 그리기용 Path(dart:ui)와 이름이 겹쳐서

import '../app_scope.dart';
import '../models/course.dart';
import '../models/nearby.dart';
import '../nearby.dart';
import '../route.dart';
import '../theme.dart';
import 'nearby_card.dart' show NearbyPin;
import 'course_map.dart' show Epsg3857NoRepeat, fitWhenSized, jejuCameraConstraint, jejuMinZoom, osmAttribution, osmTiles;
import 'two_finger_hint.dart';

LatLng _ll(Pt p) => LatLng(p[1], p[0]);

/// 코스 상세 지도: 길을 경사도 색으로, 1km 표지, 500m 마다 진행 방향 화살표, 출발점,
/// 높이 그래프에서 가리킨 지점([hoverAt]), 출발점 근처 주차장·화장실·정류장 작은 표지([places]). 계산은 route.dart(웹 route.ts 와 같음).
class RouteMap extends StatefulWidget {
  const RouteMap({super.key, required this.path, required this.profile, this.hoverAt, this.places = const []});

  final List<Pt> path;
  final List<Pt> profile;
  final Pt? hoverAt;
  final List<NearbyPlace> places;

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
    final profile = widget.profile, hoverAt = widget.hoverAt;
    // 지도 크기를 알아야 화살표 간격을 화면 픽셀로 잴 수 있음 (코스를 이 칸에 꼭 맞춰 보여 주므로)
    return LayoutBuilder(
      builder: (context, box) {
        final gaps = arrowGaps(fitMetersPerPixel(path, box.maxWidth, box.maxHeight));
        return _buildMap(line, fit, profile, hoverAt, gaps);
      },
    );
  }

  Widget _buildMap(List<LatLng> line, CameraFit fit, List<Pt> profile, Pt? hoverAt, ({double arrowM, double markM}) gaps) {
    final path = widget.path;
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        backgroundColor: AppColors.primarySoft, // 타일이 오기 전 바탕
        minZoom: jejuMinZoom, // 줄여도 제주도 전체까지만
        cameraConstraint: jejuCameraConstraint,
        // 지구를 되풀이해 그리지 않음 (이유는 course_map.dart 의 Epsg3857NoRepeat)
        crs: const Epsg3857NoRepeat(),
        // 처음엔 출발점, 지도 크기가 정해지면 코스 전체에 맞춰 옮김 (이유는 course_map.dart 의 fitWhenSized)
        initialCenter: line.first,
        initialZoom: 13,
        onMapReady: () => fitWhenSized(_map, fit, () => mounted),
        interactionOptions: mapInScrollInteraction,
      ),
      children: [
        // 오프라인 저장한 코스면 저장한 타일로 (오름 안에서 인터넷이 안 돼도 지도가 보이게)
        osmTiles(saved: AppScope.maybeOf(context)?.offline?.savedTile),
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
        // 출발점 근처 시설: 길·표지보다 아래 층에 두어 코스를 가리지 않게. 길게 누르면 이름·거리
        MarkerLayer(
          markers: [
            for (final p in widget.places)
              Marker(
                point: LatLng(p.lat, p.lng),
                width: 20,
                height: 20,
                child: Tooltip(
                  message: '${nearbyKindLabel(p.kind)} ${p.name} · ${formatNearbyDistance(p.distanceM)}',
                  child: NearbyPin(kind: p.kind),
                ),
              ),
          ],
        ),
        MarkerLayer(
          markers: [
            // 진행 방향 화살표 — 갔다가 되돌아오는 구간도 방향을 알 수 있게. 그 자리 경사 색의 꺾쇠.
            for (final a in arrowMarks(path, profile: profile, gaps: gaps)) // 이 화면에서 서로·1km 표지와 겹치지 않게
              Marker(
                point: _ll(a.at),
                width: 16,
                height: 16,
                child: IgnorePointer(
                  child: Transform.rotate(
                    angle: a.deg * math.pi / 180,
                    child: CustomPaint(painter: ArrowPainter(toneColor(a.tone))),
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
                      decoration: BoxDecoration(color: AppColors.surface, borderRadius: BorderRadius.circular(6)),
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
        const TwoFingerHint(), // 한 손가락으로 끌면 "두 손가락으로" 안내 (출처·버튼은 위에 그대로)
        osmAttribution,
      ],
    );
  }
}

/// 흰 화살표(진한 테두리). 위쪽(북)을 가리키게 그리고 Transform.rotate 로 돌립니다.
class ArrowPainter extends CustomPainter {
  const ArrowPainter(this.color, {this.halo = true});

  final Color color; // 그 자리 경사 색
  final bool halo; // 같은 색 길 위에서도 보이게 얇은 흰 테두리 (설명 줄에서는 끔)

  @override
  void paint(Canvas canvas, Size s) {
    final k = s.width / 16;
    // 단순한 꺾쇠 ^ (위쪽 = 진행 방향, Transform.rotate 로 돌림) — 웹 CourseMap 의 화살표와 같은 모양
    final p = Path()
      ..moveTo(3.5 * k, 10.5 * k)
      ..lineTo(8 * k, 5.5 * k)
      ..lineTo(12.5 * k, 10.5 * k);
    Paint line(Color c, double w) => Paint()
      ..color = c
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * k
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    if (halo) canvas.drawPath(p, line(Colors.white, 5));
    canvas.drawPath(p, line(color, 2.6));
  }

  @override
  bool shouldRepaint(covariant ArrowPainter old) => old.color != color || old.halo != halo;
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
        border: Border.all(color: AppColors.surface, width: 2), // 글자·테두리는 카드 색: 어두운 화면이면 밝은 바탕에 어두운 글자로 뒤집힘(웹과 같음)
      ),
      child: Text(
        '${km}km',
        style: TextStyle(color: AppColors.surface, fontSize: 10, fontWeight: FontWeight.w700),
      ),
    );
  }
}
