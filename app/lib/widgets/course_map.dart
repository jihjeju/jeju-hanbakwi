// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' hide Path; // 그리기용 Path(dart:ui)와 이름이 겹쳐서
import 'package:url_launcher/url_launcher.dart';

import '../app_scope.dart';
import '../format.dart';
import '../locate.dart';
import '../models/course.dart';
import '../theme.dart';
import 'two_finger_hint.dart';

LatLng _ll(Pt p) => LatLng(p[1], p[0]);

/// 지구를 옆으로 되풀이해 그리지 않는 지도 좌표계(제주만 보면 되므로).
/// flutter_map 8.3 은 되풀이 지도에 선(Polyline)을 그릴 때 '끝없는 반복' 검사에 걸려 선이 안 그려질 때가 있어서 씁니다.
class Epsg3857NoRepeat extends Epsg3857 {
  const Epsg3857NoRepeat();

  @override
  bool get replicatesWorldLongitude => false;
}

/// OpenStreetMap 타일 (키 필요 없음). 목록 지도와 상세 지도가 같이 씁니다.
/// 그림 지도처럼 보이게 타일마다 색을 파스텔로 바꿉니다(theme.dart 의 illustTileMatrix).
/// [saved] 를 주면 오프라인 저장한 타일을 먼저 쓰고, 없는 타일만 네트워크에서 받습니다.
TileLayer osmTiles({SavedTile? saved}) => TileLayer(
  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileProvider: saved == null ? null : SavedFirstTileProvider(saved),
  // OSM 타일 서버는 앱을 알아볼 수 있는 이름을 요구합니다.
  userAgentPackageName: 'com.goldmagnet.jejuhanbakwi',
  // 어두운 화면이면 바탕을 뒤집어 어둡게(darkTileMatrix)
  tileBuilder: (context, tile, _) => ColorFiltered(colorFilter: ColorFilter.matrix(AppColors.isDark ? darkTileMatrix : illustTileMatrix), child: tile),
);

/// 저장한 타일 찾기: 있으면 그림, 없으면 null (OfflineController.savedTile)
typedef SavedTile = ImageProvider? Function(int z, int x, int y);

/// 저장한 타일 → 없으면 네트워크. TileLayer 가 사라질 때 이 객체도 닫으므로 지도를 그릴 때마다 새로 만듭니다.
class SavedFirstTileProvider extends NetworkTileProvider {
  SavedFirstTileProvider(this.saved);
  final SavedTile saved;

  @override
  ImageProvider getImageWithCancelLoadingSupport(TileCoordinates coordinates, TileLayer options, Future<void> cancelLoading) =>
      saved(coordinates.z, coordinates.x, coordinates.y) ?? super.getImageWithCancelLoadingSupport(coordinates, options, cancelLoading);
}

/// 겹치는 번호 벌리기: 화면 위 자리(px)끼리 [gap] 보다 가까운 번호들을 한 묶음으로 보고,
/// 묶음 가운데에 gap 간격으로 옆으로 나란히 놓을 만큼 옮길 거리를 돌려줍니다. (웹 lib/mapStyle.ts 의 spreadOverlaps 와 같은 답)
/// 예: 제주항 근처 5·9·6번이 왕관까지 겹쳐 누르기 어려웠음. 확대하면 떨어져서 다시 제자리.
List<Offset> spreadOverlaps(List<Offset> points, double gap) {
  // 벌린 번호가 옆 번호와 새로 겹칠 수 있어서(예: 10·7 을 벌리니 7 이 4 에 닿음) 겹침이 없어질 때까지 몇 번 되풀이
  var cur = points;
  for (var round = 0; round < 6; round++) {
    final off = _spreadOnce(cur, gap);
    if (off.every((o) => o == Offset.zero)) break;
    cur = [for (var i = 0; i < cur.length; i++) cur[i] + off[i]];
  }
  return [for (var i = 0; i < points.length; i++) cur[i] - points[i]];
}

List<Offset> _spreadOnce(List<Offset> points, double gap) {
  final root = [for (var i = 0; i < points.length; i++) i];
  int find(int i) => root[i] == i ? i : (root[i] = find(root[i]));
  // 닿아 있는 번호(간격이 gap 정도)도 같은 묶음으로 — 이미 벌려 둔 줄에 새 번호가 닿으면 줄 전체를 다시 고르게 놓기 위해
  final overlap = <int>{}; // 정말 겹친 번호(gap 보다 가까움)가 들어 있는 묶음만 옮김
  for (var i = 0; i < points.length; i++) {
    for (var j = i + 1; j < points.length; j++) {
      final d = (points[i] - points[j]).distance;
      if (d < gap + 0.01) root[find(j)] = find(i);
      if (d < gap - 0.01) overlap.add(i);
    }
  }
  final out = List.filled(points.length, Offset.zero);
  final groups = <int, List<int>>{};
  for (var i = 0; i < points.length; i++) {
    groups.putIfAbsent(find(i), () => []).add(i);
  }
  for (final g in groups.values) {
    if (g.length < 2 || !g.any(overlap.contains)) continue;
    g.sort((a, b) => points[a].dx != points[b].dx ? points[a].dx.compareTo(points[b].dx) : a.compareTo(b)); // 왼쪽 번호는 왼쪽에
    final cx = g.map((i) => points[i].dx).reduce((a, b) => a + b) / g.length;
    final cy = g.map((i) => points[i].dy).reduce((a, b) => a + b) / g.length;
    for (var k = 0; k < g.length; k++) {
      out[g[k]] = Offset(cx + (k - (g.length - 1) / 2) * gap, cy) - points[g[k]];
    }
  }
  return out;
}

/// 겹친 번호를 벌릴 때 간격(px): 번호 그림 폭(40)보다 조금 좁게 — 살짝 붙어 보여도 각각 누를 수 있음
const double pinGap = 36;

/// 가장 많이 줄였을 때의 확대 정도. 9 면 휴대폰 폭 지도에도 제주도가 한 번에 다 들어옵니다(더 줄이면 세계가 보여서 막음).
/// 웹 lib/mapStyle.ts 의 JEJU_MIN_ZOOM 과 같은 값.
const double jejuMinZoom = 9;

/// 지도를 끌어도 화면 가운데가 제주도 + 둘레 바다 밖으로 나가지 않게 (웹 JEJU_BOUNDS 와 같은 범위)
final CameraConstraint jejuCameraConstraint = CameraConstraint.containCenter(
  bounds: LatLngBounds(const LatLng(33.0, 125.9), const LatLng(33.75, 127.15)),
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

/// 코스 길이 크게 보이게 확대할 때의 가장 큰 확대 정도 (짧은 코스도 너무 가까이 붙지 않게)
const double routeMaxZoom = 15;

/// 코스들의 실제 길(shape)이 모두 들어오는 범위. 길 자료가 없는 코스는 출발점으로.
/// (출발점 번호만으로 맞추면 길이 화면 밖으로 삐져나가서, 고르거나 검색했을 때 길 전체가 크게 보이게 함)
LatLngBounds routeBounds(List<CourseSummary> courses) => LatLngBounds.fromPoints([
  for (final c in courses) ...(c.shape.isEmpty ? [LatLng(c.startLat, c.startLng)] : [for (final p in c.shape) _ll(p)]),
]);

/// 출발점 번호: 난이도 색 오름(언덕) 모양 + 가운데 번호. 웹 mapStyle.ts 의 SVG 와 같은 모양(40×34 기준).
/// [crowned] 면 완주한 코스: 오름 꼭대기에 노란 왕관을 씌웁니다.
class HillPin extends StatelessWidget {
  const HillPin({super.key, required this.number, required this.color, this.scale = 1, this.crowned = false});

  final int number;
  final Color color;
  final double scale;
  final bool crowned;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 40 * scale,
      height: 34 * scale,
      child: Stack(
        clipBehavior: Clip.none, // 왕관은 번호 칸 위로 삐져나옴(누르는 자리는 그대로)
        children: [
          Positioned.fill(child: CustomPaint(painter: _HillPainter(color))),
          // 왕관 아래(y=9)가 꼭대기(y≈7)보다 내려와 모자처럼 씌워 보이게 (웹 globals.css 와 같은 -3, -5 이상은 떠 보였음)
          if (crowned)
            Positioned(
              left: 11 * scale,
              top: -3 * scale,
              child: CustomPaint(key: const ValueKey('crown'), size: Size(18 * scale, 14 * scale), painter: const _CrownPainter()),
            ),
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

/// 왕관: 오름 그림과 같은 결로 — 흰 테두리 · 왼쪽 밝은 면 · 둥근 끝(구슬 3개). 웹 mapStyle.ts 의 왕관 SVG 와 같은 모양(18×14 기준)
class _CrownPainter extends CustomPainter {
  const _CrownPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 18, size.height / 14);
    final crown = Path()
      ..moveTo(3, 12.5)
      ..quadraticBezierTo(2.7, 8.5, 2.5, 4.6)
      ..lineTo(6, 8)
      ..lineTo(9, 2.6)
      ..lineTo(12, 8)
      ..lineTo(15.5, 4.6)
      ..quadraticBezierTo(15.3, 8.5, 15, 12.5)
      ..quadraticBezierTo(9, 13.5, 3, 12.5)
      ..close();
    final fill = Paint()..color = AppColors.crown;
    Paint outline(double w) => Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = w
      ..strokeJoin = StrokeJoin.round;
    // 오름 아래 그림자처럼 아주 옅은 그림자 (웹은 .course-pin--hill 의 drop-shadow 가 왕관에도 걸림)
    canvas.drawShadow(crown, const Color(0x33000000), 0.8, false);
    canvas.drawPath(crown, fill);
    canvas.drawPath(crown, outline(1.4));
    // 왼쪽 밝은 면 (오름의 밝은 면과 같은 흰색 반투명)
    final light = Path()
      ..moveTo(4.2, 11.8)
      ..quadraticBezierTo(4, 9.5, 3.9, 7.2)
      ..lineTo(5.6, 8.8)
      ..quadraticBezierTo(5.2, 10.3, 5.5, 11.9)
      ..close();
    canvas.drawPath(light, Paint()..color = const Color(0x66FFFFFF));
    // 끝의 구슬 3개
    for (final tip in const [Offset(2.5, 4.3), Offset(9, 2.4), Offset(15.5, 4.3)]) {
      canvas.drawCircle(tip, 1.4, fill);
      canvas.drawCircle(tip, 1.4, outline(1));
    }
  }

  @override
  bool shouldRepaint(covariant _CrownPainter oldDelegate) => false;
}

/// 지도 출처: 오른쪽 아래 작은 ⓘ 버튼, 누르면 "OpenStreetMap 기여자"(누르면 저작권 페이지)가 펼쳐짐.
/// OpenStreetMap 라이선스(ODbL)는 지도에 출처를 보이게 하라고 해서, 글줄 대신 이 방식으로 둡니다(웹과 같음).
final osmAttribution = RichAttributionWidget(
  showFlutterMapAttribution: false,
  attributions: [
    TextSourceAttribution(
      'OpenStreetMap 기여자',
      onTap: () => launchUrl(Uri.parse('https://www.openstreetmap.org/copyright'), mode: LaunchMode.externalApplication),
    ),
  ],
);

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
            color: AppColors.surface.withValues(alpha: 0.9),
            borderRadius: BorderRadius.circular(AppRadius.pill),
            boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 3)],
          ),
          child: Text(
            o.name,
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.ink),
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
/// 지도는 처음과 조건(거리·난이도·정렬·검색)을 바꿨을 때만 번호에 맞춰 화면을 잡고([fitVersion]),
/// "더 보기"로 목록이 늘 때는 보던 확대 정도를 그대로 둡니다.
/// 번호를 눌러 코스를 고르면 그 코스 길이 크게 보이게 확대하고, 검색했을 때([fitToRoutes])는 찾은 코스들의 길에 맞춥니다.
class CourseMap extends StatefulWidget {
  const CourseMap({
    super.key,
    required this.courses,
    required this.center,
    this.picked,
    this.fitVersion = 0,
    this.fitToRoutes = false,
    this.ranIds = const [],
    required this.onTap,
    this.onLocate,
  });

  final List<CourseSummary> courses;
  final ({double lat, double lng, String label}) center;
  final CourseSummary? picked;

  /// 이 값이 바뀌면 지도를 지금 번호들에 맞춰 다시 잡습니다(거리·난이도 등 조건을 바꿨을 때, 컨트롤러의 mapFitVersion).
  final int fitVersion;

  /// 검색 중이면 true: 기준 위치(제주시청)는 빼고 찾은 코스들의 길에 맞춰 크게 보여 줌
  final bool fitToRoutes;

  /// 완주한 코스 번호들: 지도 번호 위에 노란 왕관
  final List<int> ranIds;
  final void Function(CourseSummary course) onTap;

  /// 지도 오른쪽 위 "내 위치" 버튼을 누르면 부름. 찾은 위치를 돌려주면 지도가 그곳으로 부드럽게 옮겨 갑니다(못 찾으면 null).
  /// 없으면 버튼을 그리지 않습니다.
  final Future<Position?> Function()? onLocate;

  @override
  State<CourseMap> createState() => _CourseMapState();
}

class _CourseMapState extends State<CourseMap> with SingleTickerProviderStateMixin {
  final MapController _map = MapController();

  /// 번호를 눌렀을 때 확대를 부드럽게 보여 주는 움직임 (0.7초). flutter_map 에는 움직이며 옮기는 기능이 없어 직접 만듭니다.
  late final AnimationController _move = AnimationController(vsync: this, duration: const Duration(milliseconds: 700));
  late final Animation<double> _moveCurve = CurvedAnimation(parent: _move, curve: Curves.easeInOutCubic);
  VoidCallback? _moveStep;

  @override
  void dispose() {
    _move.dispose();
    _map.dispose();
    super.dispose();
  }

  /// 지금 화면에서 [fit] 의 화면까지 가운데·확대 정도를 조금씩 바꿔 가며 옮깁니다.
  /// 휴대폰 설정에서 "애니메이션 줄이기"를 켰으면 움직이지 않고 바로 맞춥니다.
  void _animateTo(CameraFit fit) {
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) return fitWhenSized(_map, fit, () => mounted);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final from = _map.camera;
      if (from.nonRotatedSize.width <= 0) return fitWhenSized(_map, fit, () => mounted); // 크기가 아직 없으면 그냥 맞춤
      final to = fit.fit(from);
      final lat = Tween(begin: from.center.latitude, end: to.center.latitude);
      final lng = Tween(begin: from.center.longitude, end: to.center.longitude);
      final zoom = Tween(begin: from.zoom, end: to.zoom);
      if (_moveStep != null) _move.removeListener(_moveStep!); // 움직이는 중에 다른 번호를 누르면 거기서부터 새로
      _moveStep = () {
        final t = _moveCurve.value;
        _map.move(LatLng(lat.transform(t), lng.transform(t)), zoom.transform(t));
      };
      _move
        ..addListener(_moveStep!)
        ..forward(from: 0);
    });
    WidgetsBinding.instance.scheduleFrame();
  }

  List<CourseSummary> get courses => widget.courses;
  CourseSummary? get picked => widget.picked;

  /// 기준 위치 + 지금 번호들이 모두 들어오는 화면. 검색 중이면 찾은 코스들의 길이 크게 보이는 화면.
  CameraFit get _fit {
    if (widget.fitToRoutes && courses.isNotEmpty) return _routeFit(courses);
    final center = widget.center;
    final points = [LatLng(center.lat, center.lng), for (final c in courses) LatLng(c.startLat, c.startLng)];
    return CameraFit.bounds(bounds: LatLngBounds.fromPoints(points), padding: const EdgeInsets.all(28), maxZoom: 13);
  }

  /// 내 위치 버튼: 찾으면 그 둘레(약 1km 안팎, 확대 14)가 보이게 부드럽게 옮김
  bool _locating = false; // 버튼을 눌러 찾는 중이면 도는 표시

  Future<void> _locate() async {
    setState(() => _locating = true);
    final p = await widget.onLocate?.call();
    if (!mounted) return;
    setState(() => _locating = false);
    if (p == null) return;
    _animateTo(CameraFit.coordinates(coordinates: [LatLng(p.lat, p.lng)], maxZoom: 14, minZoom: 14));
  }

  CameraFit _routeFit(List<CourseSummary> cs) =>
      CameraFit.bounds(bounds: routeBounds(cs), padding: const EdgeInsets.all(32), maxZoom: routeMaxZoom);

  @override
  void didUpdateWidget(CourseMap old) {
    super.didUpdateWidget(old);
    final p = picked;
    if (p != null && p.id != old.picked?.id) {
      // 번호를 눌러 고른 코스: 그 코스 길이 화면에 꽉 차게 — 한 번에 뛰지 않고 부드럽게 확대
      _animateTo(_routeFit([p]));
    } else if (widget.fitVersion != old.fitVersion && courses.isNotEmpty) {
      // 조건을 바꿔 새 목록이 오면 그 번호들이 다 보이게 다시 잡음 (예: 10km~ 코스는 멀리 있어서 안 보였음)
      fitWhenSized(_map, _fit, () => mounted);
    }
  }

  @override
  Widget build(BuildContext context) {
    final center = widget.center;
    final here = LatLng(center.lat, center.lng);
    final route = picked?.shape ?? const <Pt>[];
    final fit = _fit;
    return FlutterMap(
      mapController: _map,
      options: MapOptions(
        crs: const Epsg3857NoRepeat(),
        backgroundColor: AppColors.primarySoft, // 타일이 오기 전 바탕
        minZoom: jejuMinZoom,
        cameraConstraint: jejuCameraConstraint,
        // 처음에는 기준 위치를 넓게 보여 주고, 지도 크기가 정해지면 번호들에 맞춰 옮깁니다(fitWhenSized).
        // 그 뒤로는 조건을 바꿀 때만 다시 맞춥니다(didUpdateWidget).
        initialCenter: here,
        initialZoom: 10,
        onMapReady: () => fitWhenSized(_map, fit, () => mounted),
        interactionOptions: mapInScrollInteraction,
      ),
      children: [
        osmTiles(saved: AppScope.maybeOf(context)?.offline?.savedTile),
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
                message: center.label,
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
          ],
        ),
        // 코스 번호: 지도를 확대·축소할 때마다 겹치는 번호를 옆으로 벌려 다시 놓음 (spreadOverlaps)
        Builder(builder: (context) {
          final camera = MapCamera.of(context);
          final at = [for (final c in courses) camera.projectAtZoom(LatLng(c.startLat, c.startLng))];
          final off = spreadOverlaps(at, pinGap);
          return MarkerLayer(
            markers: [
              for (var i = 0; i < courses.length; i++)
                _pin(courses[i], courseNumber(courses[i].no, i), at: off[i] == Offset.zero ? null : camera.unprojectAtZoom(at[i] + off[i])), // 코스 고유 번호(제주시청에서 가까운 순)
            ],
          );
        }),
        const TwoFingerHint(), // 한 손가락으로 끌면 "두 손가락으로" 안내 (출처·버튼은 위에 그대로)
        osmAttribution,
        if (widget.onLocate != null)
          Align(
            alignment: Alignment.topRight,
            child: Padding(
              padding: const EdgeInsets.all(10),
              child: Tooltip(
                message: '내 위치로',
                child: Material(
                  color: AppColors.surface,
                  shape: const CircleBorder(),
                  elevation: 2,
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: _locating ? null : _locate,
                    child: SizedBox(
                      width: 40,
                      height: 40,
                      child: Center(
                        child: _locating
                            ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                            : Icon(Icons.my_location, size: 22, color: AppColors.primary, semanticLabel: '내 위치로'),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }

  /// [at]: 겹쳐서 옆으로 옮긴 자리 (없으면 출발점)
  Marker _pin(CourseSummary c, int number, {LatLng? at}) {
    final scale = picked?.id == c.id ? 1.2 : 1.0; // 고른 번호는 조금 크게
    return Marker(
      point: at ?? LatLng(c.startLat, c.startLng),
      width: 40 * scale,
      height: 34 * scale,
      alignment: Alignment.topCenter, // 언덕 바닥이 출발점에 앉도록
      child: Semantics(
        button: true,
        label: widget.ranIds.contains(c.id) ? '$number번 ${c.name}, 완주' : '$number번 ${c.name}',
        child: GestureDetector(
          onTap: () => widget.onTap(c),
          child: HillPin(
            number: number,
            color: toneColor(difficultyTone(c.difficulty)),
            scale: scale,
            crowned: widget.ranIds.contains(c.id),
          ),
        ),
      ),
    );
  }
}
