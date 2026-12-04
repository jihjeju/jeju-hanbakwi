// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' show LatLng;
import 'package:url_launcher/url_launcher.dart';

import '../models/course.dart';
import '../run_nav.dart';
import '../theme.dart';
import 'course_map.dart' show Epsg3857NoRepeat, jejuCameraConstraint, jejuMinZoom, osmTiles;

LatLng _ll(Pt p) => LatLng(p[1], p[0]);

/// 내비 보기 확대 정도: 눕힌 지도에서 발밑 골목까지 보이게 평면 보기(16)보다 한 칸 크게
const double navZoom = 17;

/// 달리기 "내비 보기": 자동차 길 안내처럼 지도를 뒤로 눕히고(원근) 달리는 방향이 화면 위로 오게 돌림.
/// 내 자리는 화면 아래쪽(NavLens.meAt)에 세운 화살표로 그리고, 지도는 따라가기만 함(손으로 끌려면 평면 보기).
/// flutter_map 에 3D 기울이기가 없어서, 눕힌 만큼 더 큰 지도를 그린 뒤 Transform 으로 눕힙니다(계산은 run_nav.dart).
class NavRunMap extends StatefulWidget {
  const NavRunMap({super.key, required this.path, required this.segments, required this.me, this.heading, this.pathIndex = 0});

  final List<Pt> path;
  final List<List<Pt>> segments;
  final Pt me;
  final double? heading; // 없으면(아직 움직이지 않음) 북쪽이 위
  final int pathIndex;

  @override
  State<NavRunMap> createState() => _NavRunMapState();
}

class _NavRunMapState extends State<NavRunMap> with SingleTickerProviderStateMixin {
  final MapController _map = MapController();
  // 위치는 1초에 한 번쯤 오므로, 그 사이를 0.7초 동안 부드럽게 옮기고 돌림 (뚝뚝 끊겨 돌면 어지러움)
  late final AnimationController _glide = AnimationController(vsync: this, duration: const Duration(milliseconds: 700))
    ..addListener(_apply);
  bool _ready = false;
  Offset _offset = Offset.zero; // 지도 칸 가운데 → 내 자리 (내 자리를 화면 아래쪽에 두려고)
  late LatLng _fromC = _ll(widget.me), _toC = _fromC;
  late double _fromH = widget.heading ?? 0, _toH = _fromH; // _toH 는 360 을 넘을 수 있음 (가장 짧게 돌려고 펼친 값)

  double get _t => Curves.easeOut.transform(_glide.value);
  LatLng get _center => LatLng(_fromC.latitude + (_toC.latitude - _fromC.latitude) * _t, _fromC.longitude + (_toC.longitude - _fromC.longitude) * _t);
  double get _heading => _fromH + (_toH - _fromH) * _t;

  @override
  void didUpdateWidget(NavRunMap old) {
    super.didUpdateWidget(old);
    if (widget.me == old.me && widget.heading == old.heading) return;
    // 지금 보이는 자리·방향에서 새 자리·방향으로 이어서 움직임
    final c = _center, h = _heading;
    _fromC = c;
    _fromH = h;
    _toC = _ll(widget.me);
    _toH = h + turnDeg(h, widget.heading ?? h);
    _glide.forward(from: 0);
  }

  void _apply() {
    if (!_ready || !mounted) return; // 지도가 준비되기 전에 옮기면 오류
    // 먼저 돌리고 옮김: move 의 offset 은 지금 돌아간 각도를 기준으로 계산됨
    _map.rotate(-_heading);
    _map.move(_center, navZoom, offset: _offset);
  }

  @override
  void dispose() {
    _glide.dispose();
    _map.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, box) {
        final lens = NavLens(box.biggest);
        final plane = lens.planeRect();
        final offset = lens.pivot - plane.center;
        if (offset != _offset) {
          _offset = offset; // 휴대폰을 펴고 접어 칸 크기가 바뀌면 다시 맞춤
          WidgetsBinding.instance.addPostFrameCallback((_) => _apply());
        }
        return ClipRect(
          child: Stack(
            children: [
              Positioned.fill(child: ColoredBox(color: AppColors.primarySoft)),
              Positioned.fill(
                child: IgnorePointer(
                  child: Transform(
                    transform: lens.matrix(),
                    child: Stack(clipBehavior: Clip.none, children: [Positioned.fromRect(rect: plane, child: _flatMap())]),
                  ),
                ),
              ),
              // 먼 곳(화면 맨 위)은 지도가 아주 작아 어지러우므로 하늘처럼 흐리게 가림
              Positioned(
                left: 0,
                right: 0,
                top: 0,
                height: box.maxHeight * 0.16,
                child: IgnorePointer(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [AppColors.sand, AppColors.sand.withValues(alpha: 0)],
                      ),
                    ),
                  ),
                ),
              ),
              // 내 자리 화살표: 눕힌 지도 밖에 세워서 그림 (지도와 함께 누우면 납작해져 안 보임)
              Positioned(
                left: lens.pivot.dx - 22,
                top: lens.pivot.dy - 26,
                width: 44,
                height: 52,
                child: const IgnorePointer(child: CustomPaint(painter: _ArrowPainter())),
              ),
              Positioned(
                right: 0,
                bottom: 0,
                // 출처: 눕힌 지도 안에 두면 함께 누워 읽기 어려워서 밖에 작게
                child: GestureDetector(
                  onTap: () => launchUrl(Uri.parse('https://www.openstreetmap.org/copyright'), mode: LaunchMode.externalApplication),
                  child: ColoredBox(
                    color: AppColors.surface.withValues(alpha: 0.85),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      child: Text('© OpenStreetMap 기여자', style: TextStyle(fontSize: 11, color: AppColors.muted)),
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  /// 눕히기 전의 평평한 지도: 지나온 코스(흐림) · 남은 코스(굵은 초록) · 내가 달린 선(파랑) · 출발점
  Widget _flatMap() {
    final path = widget.path;
    final passed = [for (final p in passedPath(path, widget.me, widget.pathIndex)) _ll(p)];
    final left = [for (final p in remainingPath(path, widget.me, widget.pathIndex)) _ll(p)];
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        backgroundColor: AppColors.primarySoft,
        minZoom: jejuMinZoom,
        cameraConstraint: jejuCameraConstraint,
        crs: const Epsg3857NoRepeat(),
        initialCenter: _ll(widget.me),
        initialZoom: navZoom,
        initialRotation: -(widget.heading ?? 0),
        onMapReady: () {
          _ready = true;
          _apply();
        },
        interactionOptions: const InteractionOptions(flags: InteractiveFlag.none),
      ),
      children: [
        osmTiles(),
        PolylineLayer(
          polylines: [
            if (passed.length >= 2) Polyline(points: passed, color: AppColors.muted.withValues(alpha: 0.55), strokeWidth: 9, strokeCap: StrokeCap.round),
            if (left.length >= 2)
              Polyline(points: left, color: AppColors.primary, strokeWidth: 12, borderColor: Colors.white, borderStrokeWidth: 4, strokeCap: StrokeCap.round, strokeJoin: StrokeJoin.round),
            for (final seg in widget.segments)
              if (seg.length >= 2)
                Polyline(
                  points: [for (final p in seg) _ll(p)],
                  color: AppColors.sea,
                  strokeWidth: 9,
                  borderColor: Colors.white,
                  borderStrokeWidth: 3,
                  strokeCap: StrokeCap.round,
                  strokeJoin: StrokeJoin.round,
                ),
          ],
        ),
        MarkerLayer(
          markers: [
            if (path.isNotEmpty)
              Marker(
                point: _ll(path.first),
                width: 22,
                height: 22,
                child: Container(
                  decoration: BoxDecoration(color: AppColors.primaryDark, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 4)),
                ),
              ),
          ],
        ),
      ],
    );
  }
}

/// 앞을 가리키는 화살표 (위쪽이 달리는 방향). 감귤색에 흰 테두리와 그림자로 지도 위에서 또렷하게
class _ArrowPainter extends CustomPainter {
  const _ArrowPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final arrow = Path()
      ..moveTo(w / 2, 0)
      ..lineTo(w, h)
      ..lineTo(w / 2, h * 0.74)
      ..lineTo(0, h)
      ..close();
    canvas.drawShadow(arrow, Colors.black, 4, false);
    canvas.drawPath(arrow, Paint()..color = AppColors.accent);
    canvas.drawPath(
      arrow,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.5
        ..strokeJoin = StrokeJoin.round,
    );
  }

  @override
  bool shouldRepaint(_ArrowPainter old) => false;
}
