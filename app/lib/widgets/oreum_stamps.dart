// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' hide Path; // 그리기용 Path(dart:ui)와 이름이 겹쳐서

import '../controllers/oreum_stamps_controller.dart';
import '../format.dart';
import '../models/course.dart';
import '../stamps.dart';
import '../theme.dart';
import 'course_map.dart' show Epsg3857NoRepeat, fitWhenSized, jejuCameraConstraint, jejuMinZoom, osmAttribution, osmTiles;
import 'state_views.dart';
import 'two_finger_hint.dart';

/// 제주도 섬이 꼭 맞게 들어오는 범위 — 도장 지도를 처음 열 때 (웹 lib/mapStyle.ts 의 JEJU_ISLAND 와 같은 값)
final LatLngBounds jejuIsland = LatLngBounds(const LatLng(33.19, 126.15), const LatLng(33.57, 126.98));

/// 내 코스의 "오름 도장 지도" (웹 components/OreumStamps.tsx 와 같은 내용):
/// 완주 코스가 지나는 오름마다 동백 빨강 도장, 아직인 오름은 옅은 점, 위에 "제주 오름 N개 중 M개".
/// 도장(또는 아래 이름 칩)을 누르면 오름 이름과 그 오름을 지나는 완주 코스(눌러서 코스 상세).
class OreumStamps extends StatelessWidget {
  const OreumStamps({super.key, required this.controller, required this.ran, required this.coursesLoading, required this.onOpen});
  final OreumStampsController controller;
  final List<CourseSummary> ran; // 완주한 코스
  final bool coursesLoading; // 완주한 코스를 아직 받아 오는 중
  final void Function(CourseSummary) onOpen;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        final points = controller.points;
        final board = points == null ? null : stampBoard(points, ran);
        final busy = coursesLoading || controller.loading;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.approval, color: AppColors.camellia, size: 20),
                const SizedBox(width: 6),
                const Text('오름 도장 지도', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                const SizedBox(width: 6),
                if (board != null && !busy)
                  Flexible(
                    child: Text.rich(
                      TextSpan(
                        text: '제주 오름 ${board.total}개 중 ',
                        children: [
                          TextSpan(
                            text: '${board.stamps.length}',
                            style: const TextStyle(color: AppColors.camellia, fontWeight: FontWeight.w700),
                          ),
                          const TextSpan(text: '개'),
                        ],
                      ),
                      style: TextStyle(fontSize: 13, color: AppColors.muted),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            if (busy)
              const SizedBox(height: 160, child: LoadingView(message: '도장 지도를 불러오는 중이에요...'))
            else if (board == null)
              // 서버가 꺼져 있어도 내 코스의 나머지는 보이게, 이 칸에만 안내
              _Card(child: ErrorView(message: '오름 위치를 불러오지 못했어요\n${controller.error ?? ''}'.trim(), onRetry: controller.load))
            else ...[
              Semantics(
                label: '오름 도장 진행 ${board.stamps.length} / ${board.total}',
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(AppRadius.pill),
                  child: LinearProgressIndicator(
                    value: board.total == 0 ? 0 : board.stamps.length / board.total,
                    minHeight: 6,
                    color: AppColors.camellia,
                    backgroundColor: AppColors.line,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                height: 280,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(AppRadius.card),
                  child: _StampMap(board: board, pickedId: controller.pickedId, onPick: controller.pick),
                ),
              ),
              const SizedBox(height: 10),
              if (board.stamps.isEmpty)
                _Card(
                  child: Text(
                    '코스를 완주하면 여기에 도장이 찍혀요.\n코스 상세에서 ✓ 를 눌러 보세요.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13, color: AppColors.muted),
                  ),
                )
              else ...[
                // 도장 찍은 오름 이름 칩: 지도의 작은 도장을 누르기 어려울 때
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final s in board.stamps)
                      _NameChip(name: s.oreum.name, picked: s.oreum.id == controller.pickedId, onTap: () => controller.pick(s.oreum.id)),
                  ],
                ),
                const SizedBox(height: 10),
                _Picked(stamp: board.stamps.where((s) => s.oreum.id == controller.pickedId).firstOrNull, onOpen: onOpen),
              ],
            ],
          ],
        );
      },
    );
  }
}

class _Card extends StatelessWidget {
  const _Card({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(AppRadius.card),
      border: Border.all(color: AppColors.line),
    ),
    child: child,
  );
}

class _NameChip extends StatelessWidget {
  const _NameChip({required this.name, required this.picked, required this.onTap});
  final String name;
  final bool picked;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: picked,
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppRadius.pill),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: picked ? AppColors.camellia : AppColors.surface,
          borderRadius: BorderRadius.circular(AppRadius.pill),
          border: Border.all(color: picked ? AppColors.camellia : AppColors.line),
        ),
        child: Text(name, style: TextStyle(fontSize: 13, color: picked ? Colors.white : AppColors.ink)),
      ),
    ),
  );
}

/// 고른 도장: 오름 이름 + 지나는 완주 코스 (누르면 코스 상세). 고르지 않았으면 안내 한 줄.
class _Picked extends StatelessWidget {
  const _Picked({required this.stamp, required this.onOpen});
  final OreumStamp? stamp;
  final void Function(CourseSummary) onOpen;

  @override
  Widget build(BuildContext context) {
    final s = stamp;
    if (s == null) {
      return Text('도장을 누르면 그 오름을 지나는 완주 코스를 볼 수 있어요.', style: TextStyle(fontSize: 13, color: AppColors.muted));
    }
    return _Card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text.rich(
            TextSpan(
              text: s.oreum.name,
              style: const TextStyle(fontWeight: FontWeight.w700),
              children: [
                TextSpan(
                  text: ' · 지나는 완주 코스 ${s.courses.length}개',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w400, color: AppColors.muted),
                ),
              ],
            ),
          ),
          const SizedBox(height: 4),
          for (final c in s.courses)
            InkWell(
              onTap: () => onOpen(c),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Row(
                  children: [
                    if (c.no > 0) ...[
                      Text('${c.no}번', style: TextStyle(fontSize: 13, color: AppColors.muted)),
                      const SizedBox(width: 8),
                    ],
                    Expanded(child: Text(c.name, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
                    Text(formatDistance(c.distanceM), style: TextStyle(fontSize: 13, color: AppColors.muted)),
                    Icon(Icons.chevron_right, size: 18, color: AppColors.muted),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// 지도: 옅은 점(아직) 위에 도장(완주). 고른 도장은 크게 바로 세우고 그쪽으로 옮김.
class _StampMap extends StatefulWidget {
  const _StampMap({required this.board, required this.pickedId, required this.onPick});
  final StampBoard board;
  final int? pickedId;
  final void Function(int oreumId) onPick;

  @override
  State<_StampMap> createState() => _StampMapState();
}

class _StampMapState extends State<_StampMap> {
  final _map = MapController();
  bool _ready = false;

  @override
  void didUpdateWidget(covariant _StampMap old) {
    super.didUpdateWidget(old);
    final id = widget.pickedId;
    if (_ready && id != null && id != old.pickedId) {
      final s = widget.board.stamps.where((s) => s.oreum.id == id).firstOrNull;
      if (s != null) _map.move(LatLng(s.oreum.lat, s.oreum.lng), _map.camera.zoom);
    }
  }

  @override
  void dispose() {
    _map.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final board = widget.board;
    // 고른 도장은 맨 위에 그리도록 마지막에
    final stamps = [...board.stamps]..sort((a, b) => (a.oreum.id == widget.pickedId ? 1 : 0) - (b.oreum.id == widget.pickedId ? 1 : 0));
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        crs: const Epsg3857NoRepeat(),
        backgroundColor: AppColors.primarySoft,
        minZoom: jejuMinZoom,
        cameraConstraint: jejuCameraConstraint,
        // 처음엔 섬 가운데, 지도 크기가 정해진 뒤 섬에 꼭 맞춤 (이유는 course_map.dart 의 fitWhenSized)
        initialCenter: jejuIsland.center,
        initialZoom: jejuMinZoom,
        onMapReady: () {
          _ready = true;
          fitWhenSized(_map, CameraFit.bounds(bounds: jejuIsland, padding: const EdgeInsets.all(8)), () => mounted);
        },
        interactionOptions: mapInScrollInteraction,
      ),
      children: [
        osmTiles(),
        CircleLayer(
          circles: [
            for (final o in board.rest)
              CircleMarker(point: LatLng(o.lat, o.lng), radius: 3.5, color: AppColors.muted.withValues(alpha: 0.45)),
          ],
        ),
        MarkerLayer(
          markers: [
            for (final s in stamps)
              Marker(
                point: LatLng(s.oreum.lat, s.oreum.lng),
                width: 44, // 손가락으로 누르기 쉽게 자리는 넉넉히
                height: 44,
                child: Semantics(
                  button: true,
                  label: '${s.oreum.name} 도장',
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => widget.onPick(s.oreum.id),
                    child: Center(child: StampMark(picked: s.oreum.id == widget.pickedId)),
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

/// 도장 하나: 동백 빨강 동그라미 + 흰 테 + 안쪽 점선 테 + 흰 오름 모양. 손으로 찍은 듯 살짝 기울임(고르면 크게 바로).
class StampMark extends StatelessWidget {
  const StampMark({super.key, this.picked = false});
  final bool picked;

  @override
  Widget build(BuildContext context) {
    final size = picked ? 36.0 : 26.0;
    return Transform.rotate(
      angle: picked ? 0 : -0.21, // 약 -12도 (웹 .oreum-stamp 와 같음)
      child: SizedBox(width: size, height: size, child: const CustomPaint(painter: _StampPainter())),
    );
  }
}

class _StampPainter extends CustomPainter {
  const _StampPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width / 28; // 웹 SVG viewBox 28 기준
    final c = Offset(14 * s, 14 * s);
    canvas.drawCircle(c.translate(0, 1 * s), 12 * s, Paint()..color = Colors.black.withValues(alpha: 0.25)..maskFilter = const MaskFilter.blur(BlurStyle.normal, 1.5));
    canvas.drawCircle(c, 12 * s, Paint()..color = AppColors.camellia);
    canvas.drawCircle(c, 12 * s, Paint()..color = Colors.white..style = PaintingStyle.stroke..strokeWidth = 2.2 * s);
    // 안쪽 점선 테: 짧은 호를 돌려 가며
    final dash = Paint()..color = Colors.white.withValues(alpha: 0.75)..style = PaintingStyle.stroke..strokeWidth = 1 * s;
    final r = Rect.fromCircle(center: c, radius: 8.6 * s);
    for (var i = 0; i < 15; i++) {
      canvas.drawArc(r, i * 2 * 3.14159 / 15, 0.24, false, dash);
    }
    final hill = Path()
      ..moveTo(8.2 * s, 17.6 * s)
      ..quadraticBezierTo(11 * s, 11 * s, 14 * s, 10.2 * s)
      ..quadraticBezierTo(17 * s, 11 * s, 19.8 * s, 17.6 * s)
      ..close();
    canvas.drawPath(hill, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(covariant _StampPainter oldDelegate) => false;
}
