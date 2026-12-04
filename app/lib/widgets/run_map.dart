import 'dart:math' as math;

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../models/course.dart';
import '../theme.dart';
import 'nav_run_map.dart' show MeArrowPainter;
import 'course_map.dart' show Epsg3857NoRepeat, fitWhenSized, jejuCameraConstraint, jejuMinZoom, osmAttribution, osmTiles;

LatLng _ll(Pt p) => LatLng(p[1], p[0]);

/// 달리기 지도: 코스 선(초록) 위에 내가 달린 선(파랑)과 지금 내 자리(감귤 점, 방향을 알면 그 방향을 가리키는 화살표).
/// [follow] 면 내 자리가 바뀔 때마다 지도를 따라 옮기고, 손으로 지도를 끌면 [onUserMove] 로 알려 따라가기를 끔.
class RunMap extends StatefulWidget {
  const RunMap({super.key, required this.path, required this.segments, this.me, this.heading, this.follow = false, this.onUserMove});

  final List<Pt> path;
  final List<List<Pt>> segments;
  final Pt? me;
  final double? heading; // 화살표 방향(°, 북 0) — 지도는 북쪽이 위로 고정이라 이만큼 돌려 그림
  final bool follow;
  final VoidCallback? onUserMove;

  @override
  State<RunMap> createState() => _RunMapState();
}

class _RunMapState extends State<RunMap> {
  final MapController _map = MapController();
  bool _ready = false;

  @override
  void didUpdateWidget(RunMap old) {
    super.didUpdateWidget(old);
    final me = widget.me;
    // 지도가 준비되기 전에 옮기면 오류가 나서 준비된 뒤에만
    if (_ready && widget.follow && me != null && (me != old.me || !old.follow)) {
      _map.move(_ll(me), _map.camera.zoom < 15 ? 16 : _map.camera.zoom);
    }
  }

  @override
  void dispose() {
    _map.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final path = widget.path;
    final line = [for (final p in path) _ll(p)];
    final me = widget.me;
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        backgroundColor: AppColors.primarySoft,
        minZoom: jejuMinZoom,
        cameraConstraint: jejuCameraConstraint,
        crs: const Epsg3857NoRepeat(),
        initialCenter: line.isNotEmpty ? line.first : const LatLng(33.38, 126.55),
        initialZoom: 14,
        onMapReady: () {
          _ready = true;
          if (line.length >= 2) {
            fitWhenSized(_map, CameraFit.bounds(bounds: LatLngBounds.fromPoints(line), padding: const EdgeInsets.all(24), maxZoom: 16), () => mounted);
          }
        },
        onPositionChanged: (_, hasGesture) {
          if (hasGesture) widget.onUserMove?.call();
        },
        interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
      ),
      children: [
        osmTiles(),
        PolylineLayer(
          polylines: [
            if (line.length >= 2) ...[
              Polyline(points: line, color: Colors.white, strokeWidth: 9),
              Polyline(points: line, color: AppColors.primary.withValues(alpha: 0.75), strokeWidth: 5),
            ],
            for (final seg in widget.segments)
              if (seg.length >= 2) Polyline(points: [for (final p in seg) _ll(p)], color: AppColors.sea, strokeWidth: 5, strokeCap: StrokeCap.round),
          ],
        ),
        MarkerLayer(
          markers: [
            if (line.isNotEmpty)
              Marker(
                point: line.first,
                width: 18,
                height: 18,
                child: IgnorePointer(
                  child: Container(
                    decoration: BoxDecoration(color: AppColors.primaryDark, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 3)),
                  ),
                ),
              ),
            if (me != null && widget.heading != null)
              Marker(
                point: _ll(me),
                width: 30,
                height: 36,
                child: IgnorePointer(
                  child: Transform.rotate(angle: widget.heading! * math.pi / 180, child: const CustomPaint(painter: MeArrowPainter())),
                ),
              )
            else if (me != null)
              Marker(
                point: _ll(me),
                width: 22,
                height: 22,
                child: IgnorePointer(
                  child: Container(
                    decoration: BoxDecoration(
                      color: AppColors.accent,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 3),
                      boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 4)],
                    ),
                  ),
                ),
              ),
          ],
        ),
        osmAttribution,
      ],
    );
  }
}
