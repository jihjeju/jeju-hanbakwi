// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' hide Path; // 그리기용 Path(dart:ui)와 이름이 겹쳐서

import '../format.dart';
import '../map_style.dart';
import '../models/course.dart';
import '../theme.dart';

LatLng _ll(Pt p) => LatLng(p[1], p[0]);

/// 지구를 옆으로 되풀이해 그리지 않는 지도 좌표계(제주만 보면 되므로).
/// flutter_map 8.3 은 되풀이 지도에 선(Polyline)을 그릴 때 '끝없는 반복' 검사에 걸려 선이 안 그려질 때가 있어서 씁니다.
class Epsg3857NoRepeat extends Epsg3857 {
  const Epsg3857NoRepeat();

  @override
  bool get replicatesWorldLongitude => false;
}

/// OpenStreetMap 타일 (키 필요 없음). 목록 지도와 상세 지도가 같이 씁니다.
/// 그림 지도면 타일마다 색을 파스텔로 바꿉니다(theme.dart 의 illustTileMatrix).
TileLayer osmTiles(MapStyle style) => TileLayer(
  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  // OSM 타일 서버는 앱을 알아볼 수 있는 이름을 요구합니다.
  userAgentPackageName: 'com.goldmagnet.jejuhanbakwi',
  // 타일이 서서히 나타나는(페이드) 기본 방식은 지도를 처음 열 때 만지기 전까지 그림이 안 보였습니다. 바로 보이게 합니다.
  tileDisplay: const TileDisplay.instantaneous(),
  tileBuilder: style == MapStyle.illust
      ? (context, tile, _) => ColorFiltered(colorFilter: const ColorFilter.matrix(illustTileMatrix), child: tile)
      : null,
);

/// 지도가 자리를 잡은 다음 장면에 [fit] 으로 화면을 맞춥니다. 목록 지도와 상세 지도가 같이 씁니다.
/// 지도가 준비된 순간(onMapReady)에 바로 맞추면, 안드로이드에서는 바로 뒤에 오는 "지도 크기 정해짐" 알림이
/// 맞추기 전의 확대 정도를 들고 와서 지도 그림(타일)을 엉뚱한 확대 정도로 불러오고, 맞는 그림은 지워 버렸습니다
/// (만져야 보이던 문제). 그래서 한 장면 뒤로 미루고, 크기가 아직 없으면 생길 때까지 또 미룹니다.
void fitWhenSized(MapController map, CameraFit fit, bool Function() mounted, [int tries = 0]) {
  WidgetsBinding.instance.addPostFrameCallback((_) {
    if (!mounted()) return;
    final size = map.camera.nonRotatedSize;
    if ((size.width > 0 && size.height > 0) || tries >= 60) {
      map.fitCamera(fit);
    } else {
      fitWhenSized(map, fit, mounted, tries + 1);
    }
  });
  WidgetsBinding.instance.scheduleFrame(); // 다음 장면이 오도록
}

/// 지도 바탕색(타일이 오기 전): 그림 지도는 옅은 초록
Color mapBackground(MapStyle style) => style == MapStyle.illust ? AppColors.primarySoft : AppColors.line;

/// 지도 오른쪽 위 "기본 지도로 ↔ 그림 지도로" 버튼 (FlutterMap 의 children 에 넣음)
class MapStyleButton extends StatelessWidget {
  const MapStyleButton({super.key, required this.style});

  final MapStyle style;

  @override
  Widget build(BuildContext context) {
    final label = mapToggleLabel(style);
    return Align(
      alignment: Alignment.topRight,
      child: Padding(
        padding: const EdgeInsets.all(8),
        child: Semantics(
          button: true,
          label: '지도 모양 바꾸기: $label',
          excludeSemantics: true,
          child: Material(
            color: AppColors.surface.withValues(alpha: 0.95),
            shape: const StadiumBorder(side: BorderSide(color: AppColors.line)),
            elevation: 1,
            child: InkWell(
              customBorder: const StadiumBorder(),
              onTap: toggleMapStyle,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(style == MapStyle.illust ? Icons.map_outlined : Icons.palette_outlined, size: 15, color: AppColors.ink),
                    const SizedBox(width: 4),
                    Text(
                      label,
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppColors.ink),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// 그림 지도의 출발점 번호: 난이도 색 오름(언덕) 모양 + 가운데 번호. 웹 mapStyle.ts 의 SVG 와 같은 모양(40×34 기준).
class HillPin extends StatelessWidget {
  const HillPin({super.key, required this.number, required this.color, this.scale = 1});

  final int number;
  final Color color;
  final double scale;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 40 * scale,
      height: 34 * scale,
      child: Stack(
        children: [
          Positioned.fill(child: CustomPaint(painter: _HillPainter(color))),
          Positioned(
            top: 12 * scale,
            left: 0,
            right: 0,
            child: Text(
              '$number',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w800,
                fontSize: 12 * scale,
                shadows: const [Shadow(color: Color(0x59000000), blurRadius: 2)],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _HillPainter extends CustomPainter {
  const _HillPainter(this.color);

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 40, size.height / 34); // 40×34 칸 기준으로 그림
    // 바닥 그림자
    canvas.drawOval(Rect.fromCenter(center: const Offset(20, 31.5), width: 26, height: 5), Paint()..color = const Color(0x2E000000));
    final hill = Path()
      ..moveTo(3, 29)
      ..quadraticBezierTo(9, 12, 17, 8)
      ..quadraticBezierTo(20, 6.5, 23, 8)
      ..quadraticBezierTo(31, 12, 37, 29)
      ..close();
    canvas.drawPath(hill, Paint()..color = color);
    canvas.drawPath(
      hill,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5
        ..strokeJoin = StrokeJoin.round,
    );
    // 왼쪽 밝은 면
    final light = Path()
      ..moveTo(7.5, 27)
      ..quadraticBezierTo(11, 16, 17, 10.5)
      ..quadraticBezierTo(14, 19, 13.5, 27)
      ..close();
    canvas.drawPath(light, Paint()..color = const Color(0x4DFFFFFF));
  }

  @override
  bool shouldRepaint(covariant _HillPainter oldDelegate) => oldDelegate.color != color;
}

/// 지도 아래 오른쪽 출처 (위젯이 앞에 'flutter_map | © ' 를 붙이므로 글자에는 © 를 넣지 않습니다)
const osmAttribution = SimpleAttributionWidget(source: Text('OpenStreetMap contributors'));

/// 오름 ▲ 표지 + 이름표 (고른 코스가 지나는 오름)
Marker oreumMarker(ViaOreum o) => Marker(
  point: LatLng(o.lat, o.lng),
  width: 120,
  height: 44,
  alignment: Alignment.center,
  child: IgnorePointer(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        CustomPaint(size: const Size(18, 16), painter: _TrianglePainter()),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.9),
            borderRadius: BorderRadius.circular(AppRadius.pill),
            boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 3)],
          ),
          child: Text(
            o.name,
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.ink),
          ),
        ),
      ],
    ),
  ),
);

class _TrianglePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size s) {
    final p = Path()
      ..moveTo(s.width / 2, 1)
      ..lineTo(s.width - 1, s.height - 1)
      ..lineTo(1, s.height - 1)
      ..close();
    canvas.drawPath(p, Paint()..color = AppColors.oreum);
    canvas.drawPath(
      p,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// 코스 찾기 지도: 기준 위치(감귤 점) + 코스 출발점 번호(난이도 색). 번호를 누르면 [onTap].
/// 고른 코스([picked])가 있으면 그 코스의 길(초록 선)과 지나는 오름 ▲·이름표를 그립니다.
/// 지도는 처음 한 번만 번호에 맞춰 화면을 잡고, 목록이 바뀌어도 보던 확대 정도를 그대로 둡니다.
class CourseMap extends StatefulWidget {
  const CourseMap({super.key, required this.courses, required this.center, this.picked, required this.onTap});

  final List<CourseSummary> courses;
  final ({double lat, double lng, String label}) center;
  final CourseSummary? picked;
  final void Function(CourseSummary course) onTap;

  @override
  State<CourseMap> createState() => _CourseMapState();
}

class _CourseMapState extends State<CourseMap> {
  final MapController _map = MapController();

  @override
  void dispose() {
    _map.dispose();
    super.dispose();
  }

  List<CourseSummary> get courses => widget.courses;
  CourseSummary? get picked => widget.picked;

  @override
  Widget build(BuildContext context) {
    final center = widget.center;
    final here = LatLng(center.lat, center.lng);
    final points = [here, for (final c in courses) LatLng(c.startLat, c.startLng)];
    final route = picked?.shape ?? const <Pt>[];
    final fit = CameraFit.bounds(bounds: LatLngBounds.fromPoints(points), padding: const EdgeInsets.all(28), maxZoom: 13);
    return ValueListenableBuilder<MapStyle>(
      valueListenable: mapStyle,
      builder: (context, style, _) => _buildMap(style, here, center.label, route, fit),
    );
  }

  Widget _buildMap(MapStyle style, LatLng here, String label, List<Pt> route, CameraFit fit) {
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        crs: const Epsg3857NoRepeat(),
        backgroundColor: mapBackground(style),
        // 처음에는 기준 위치를 넓게 보여 주고, 지도 크기가 정해지면 번호들에 맞춰 옮깁니다(fitWhenSized).
        // 그 뒤로는 목록이 바뀌어도 옮기지 않아 보던 확대 정도가 그대로입니다.
        initialCenter: here,
        initialZoom: 10,
        onMapReady: () => fitWhenSized(_map, fit, () => mounted),
        interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
      ),
      children: [
        osmTiles(style),
        if (route.length > 1)
          PolylineLayer(
            polylines: [
              Polyline(
                points: [for (final p in route) _ll(p)],
                color: AppColors.primary,
                strokeWidth: 4.5,
                borderColor: Colors.white,
                borderStrokeWidth: 2,
              ),
            ],
          ),
        MarkerLayer(
          markers: [
            Marker(
              point: here,
              width: 18,
              height: 18,
              child: Tooltip(
                message: label,
                child: Container(
                  decoration: BoxDecoration(
                    color: AppColors.accent,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 3),
                  ),
                ),
              ),
            ),
            if (picked != null)
              for (final o in picked!.viaOreums) oreumMarker(o),
            for (var i = 0; i < courses.length; i++) _pin(courses[i], i + 1, style),
          ],
        ),
        MapStyleButton(style: style),
        osmAttribution,
      ],
    );
  }

  Marker _pin(CourseSummary c, int number, MapStyle style) {
    final isPicked = picked?.id == c.id;
    final color = toneColor(difficultyTone(c.difficulty));
    if (style == MapStyle.illust) {
      final scale = isPicked ? 1.2 : 1.0; // 고른 번호는 조금 크게
      return Marker(
        point: LatLng(c.startLat, c.startLng),
        width: 40 * scale,
        height: 34 * scale,
        alignment: Alignment.topCenter, // 언덕 바닥이 출발점에 앉도록
        child: Semantics(
          button: true,
          label: '$number번 ${c.name}',
          child: GestureDetector(
            onTap: () => widget.onTap(c),
            child: HillPin(number: number, color: color, scale: scale),
          ),
        ),
      );
    }
    final size = isPicked ? 34.0 : 28.0; // 고른 번호는 조금 크게
    return Marker(
      point: LatLng(c.startLat, c.startLng),
      width: size,
      height: size,
      child: Semantics(
        button: true,
        label: '$number번 ${c.name}',
        child: GestureDetector(
          onTap: () => widget.onTap(c),
          child: Container(
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
              border: Border.all(color: Colors.white, width: 2),
              boxShadow: const [BoxShadow(color: Color(0x59000000), blurRadius: 4, offset: Offset(0, 1))],
            ),
            child: Text(
              '$number',
              style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: isPicked ? 14 : 12),
            ),
          ),
        ),
      ),
    );
  }
}
