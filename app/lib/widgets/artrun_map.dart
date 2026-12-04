// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' hide Path;

import '../models/course.dart' show Pt;
import '../theme.dart';
import 'course_map.dart' show Epsg3857NoRepeat, fitWhenSized, jejuCameraConstraint, jejuMinZoom, osmAttribution, osmTiles;
import 'two_finger_hint.dart';

LatLng _ll(Pt p) => LatLng(p[1], p[0]);

/// 아트런 지도 (웹 ArtrunMap 과 같음): 원래 도형(감귤색 점선) · 실제 달릴 길(초록) · 출발점.
/// 후보가 바뀌면 화면 밖에서 key 를 바꿔 새로 맞춥니다.
class ArtrunMap extends StatefulWidget {
  const ArtrunMap({super.key, required this.path, required this.target});

  final List<Pt> path;
  final List<Pt> target;

  @override
  State<ArtrunMap> createState() => _ArtrunMapState();
}

class _ArtrunMapState extends State<ArtrunMap> {
  final MapController _map = MapController();

  @override
  void dispose() {
    _map.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.path.length < 2) return const SizedBox.shrink();
    final line = [for (final p in widget.path) _ll(p)];
    final fit = CameraFit.bounds(bounds: LatLngBounds.fromPoints(line), padding: const EdgeInsets.all(20), maxZoom: 16);
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        backgroundColor: AppColors.primarySoft,
        minZoom: jejuMinZoom,
        cameraConstraint: jejuCameraConstraint,
        crs: const Epsg3857NoRepeat(),
        initialCenter: line.first,
        initialZoom: 13,
        onMapReady: () => fitWhenSized(_map, fit, () => mounted),
        interactionOptions: mapInScrollInteraction,
      ),
      children: [
        osmTiles(),
        PolylineLayer(
          polylines: [
            Polyline(points: line, color: AppColors.primary, strokeWidth: 5, borderColor: Colors.white, borderStrokeWidth: 2),
            // 원래 도형: 감귤색 점선을 길 위에 겹쳐 그림 (길이 도형에서 얼마나 벗어나는지 보이게)
            Polyline(
              points: [for (final p in widget.target) _ll(p)],
              color: AppColors.accent,
              strokeWidth: 2.5,
              pattern: StrokePattern.dashed(segments: const [6, 8]),
            ),
          ],
        ),
        MarkerLayer(
          markers: [
            Marker(
              point: line.first,
              width: 18,
              height: 18,
              child: IgnorePointer(
                child: Container(
                  decoration: BoxDecoration(
                    color: AppColors.primaryDark,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 3),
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

/// 도형 작은 그림 (0~1 선, y 위쪽이 큼 → 화면은 아래쪽이 큼이라 뒤집어 그림)
class ShapeIcon extends StatelessWidget {
  const ShapeIcon({super.key, required this.outline, this.size = 24, this.color});

  final List<Pt> outline;
  final double size;
  final Color? color; // 비우면 primary (밝기에 따라 바뀌는 색이라 기본값 자리에 못 씀)

  @override
  Widget build(BuildContext context) => SizedBox.square(dimension: size, child: CustomPaint(painter: _ShapePainter(outline, color ?? AppColors.primary)));
}

class _ShapePainter extends CustomPainter {
  _ShapePainter(this.outline, this.color);
  final List<Pt> outline;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    if (outline.length < 2) return;
    final xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
    final minX = xs.reduce((a, b) => a < b ? a : b), maxX = xs.reduce((a, b) => a > b ? a : b);
    final minY = ys.reduce((a, b) => a < b ? a : b), maxY = ys.reduce((a, b) => a > b ? a : b);
    final span = [maxX - minX, maxY - minY].reduce((a, b) => a > b ? a : b);
    final pad = size.width * 0.1;
    final k = (size.width - pad * 2) / (span == 0 ? 1 : span);
    final offX = (size.width - (maxX - minX) * k) / 2, offY = (size.height - (maxY - minY) * k) / 2;
    final path = Path();
    for (var i = 0; i < outline.length; i++) {
      final x = offX + (outline[i][0] - minX) * k, y = size.height - offY - (outline[i][1] - minY) * k;
      i == 0 ? path.moveTo(x, y) : path.lineTo(x, y);
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = size.width / 14
        ..strokeJoin = StrokeJoin.round
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(_ShapePainter old) => old.outline != outline || old.color != color;
}
