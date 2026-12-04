// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/widgets/course_map.dart';
import 'package:jeju_hanbakwi/widgets/course_shape.dart';

import 'support.dart';

/// 그림 지도(오름 모양 번호)와 줄일 수 있는 범위
void main() {
  testWidgets('코스 찾기 지도: 오름 모양 번호, 지도 모양 바꾸는 버튼은 없음, 출처는 ⓘ, 제주도 전체까지만 줄어듦', (tester) async {
    // 지도 아래 출처 글이 넘치지 않게 넓게 (screens_test.dart 의 wideView 와 같은 이유)
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(JejuApp(api: FakeApi(courses: [for (var i = 1; i <= 12; i++) course(id: i, name: '코스 $i', away: 1000 + i)]), history: MemorySearchHistoryStore()));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.byType(HillPin), findsNWidgets(10));
    expect(find.text('기본 지도로'), findsNothing);
    // 지도 출처는 ⓘ 버튼 뒤에 숨김 (누르기 전에는 글이 안 보임)
    expect(find.byType(RichAttributionWidget), findsOneWidget);
    expect(find.text('OpenStreetMap 기여자'), findsNothing);
    final options = tester.widget<FlutterMap>(find.byType(FlutterMap)).options;
    expect(options.minZoom, jejuMinZoom);
    expect(jejuMinZoom, greaterThanOrEqualTo(9));
  });

  testWidgets('완주한 코스는 지도 번호 위에 노란 왕관, 상세에서 완주를 빼면 왕관도 사라짐', (tester) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    final store = MemoryCourseMarksStore((fav: <int>[], ran: [3]));
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [for (var i = 1; i <= 5; i++) course(id: i, name: '코스 $i', away: 1000 + i)]),
      history: MemorySearchHistoryStore(),
      marksStore: store,
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    final crowned = tester.widgetList<HillPin>(find.byType(HillPin)).where((p) => p.crowned).toList();
    expect(crowned, hasLength(1));
    expect(find.byKey(const ValueKey('crown')), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('코스 3, 완주')), findsOneWidget);

    // 표시를 빼면(상세의 ✓ 를 다시 누른 것과 같음) 지도가 따라 바뀜
    AppScope.of(tester.element(find.byType(CourseMap))).marks.toggleRan(3);
    await tester.pump();
    expect(find.byKey(const ValueKey('crown')), findsNothing);
  });

  testWidgets('번호는 목록 순서가 아니라 코스 고유 번호(no) — 지도 번호와 카드 번호가 같음', (tester) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    // 고유 번호가 101~112 인 코스들 (support.dart 의 courseJson 은 no = id)
    final api = FakeApi(courses: [for (var i = 101; i <= 112; i++) course(id: i, name: '코스 $i', away: 1000 + i)]);
    await tester.pumpWidget(JejuApp(api: api, history: MemorySearchHistoryStore()));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    final pinNumbers = tester.widgetList<HillPin>(find.byType(HillPin)).map((p) => p.number).toSet();
    expect(pinNumbers, containsAll([101, 102, 110]));
    expect(pinNumbers, isNot(contains(1)));
    expect(find.text('101'), findsWidgets); // 카드 번호도 같은 101
  });

  testWidgets('사진 주소가 있어도 모든 코스를 코스 그림으로 (사진·사진 출처 없음)', (tester) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    final withPhoto = CourseSummary.fromJson(courseJson(id: 1, name: '사진 있는 코스', imageUrl: 'https://upload.wikimedia.org/a.jpg'));
    await tester.pumpWidget(JejuApp(api: FakeApi(courses: [withPhoto]), history: MemorySearchHistoryStore()));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.byType(Image), findsNothing);
    expect(find.byType(CourseShapeView), findsWidgets);
    expect(find.textContaining('사진:'), findsNothing);
  });

  test('코스 길 범위: 길(shape) 점이 모두 들어가고, 길이 없으면 출발점', () {
    final b = routeBounds([course(id: 1, lat: 33.36, lng: 126.35), course(id: 2, lat: 33.40, lng: 126.50)]);
    expect(b.south, 33.36);
    expect(b.north, closeTo(33.41, 1e-9)); // 2번 코스 길의 북쪽 끝
    expect(b.east, closeTo(126.51, 1e-9));
    final noShape = CourseSummary.fromJson(courseJson(id: 3, lat: 33.5, lng: 126.6)..['shape'] = []);
    expect(routeBounds([noShape]).center.latitude, closeTo(33.5, 1e-9));
  });

  testWidgets('번호를 눌러 고르면 그 코스 길이 크게 보이게 확대, 검색이면 찾은 코스 길에 맞춤', (tester) async {
    final courses = [for (var i = 1; i <= 5; i++) course(id: i, lat: 33.30 + i * 0.03, lng: 126.30 + i * 0.05)];
    Widget map({CourseSummary? picked, bool fitToRoutes = false, int fit = 0}) => MaterialApp(
      home: Center(
        child: SizedBox(
          width: 360,
          height: 300,
          child: CourseMap(
            courses: courses,
            center: (lat: 33.4996, lng: 126.5312, label: '제주시청'),
            picked: picked,
            fitVersion: fit,
            fitToRoutes: fitToRoutes,
            onTap: (_) {},
          ),
        ),
      ),
    );
    double zoom() => tester.widget<FlutterMap>(find.byType(FlutterMap)).mapController!.camera.zoom;
    LatLng mid() => tester.widget<FlutterMap>(find.byType(FlutterMap)).mapController!.camera.center;

    await tester.pumpWidget(map());
    await tester.pump();
    await tester.pump();
    final listZoom = zoom();
    expect(listZoom, lessThanOrEqualTo(13));

    await tester.pumpWidget(map(picked: courses[2]));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    final halfway = zoom();
    expect(halfway, greaterThan(listZoom)); // 한 번에 뛰지 않고 가는 중(0.7초 움직임)
    await tester.pumpAndSettle();
    expect(zoom(), greaterThan(halfway));
    expect(zoom(), greaterThan(listZoom + 1)); // 고른 코스 길(약 1km)에 맞춰 크게
    expect(zoom(), lessThanOrEqualTo(routeMaxZoom));
    expect(mid().latitude, closeTo(courses[2].startLat + 0.005, 0.003)); // 그 코스 길 가운데

    // 검색: 기준 위치(제주시청)는 빼고 찾은 코스 하나의 길에 맞춤
    await tester.pumpWidget(map(fitToRoutes: true, fit: 1));
    await tester.pump();
    await tester.pump();
    expect(zoom(), lessThan(listZoom + 3)); // 다섯 코스가 다 들어오게
    expect(mid().longitude, closeTo(126.455, 0.02)); // 코스들 가운데 (제주시청 126.53 쪽으로 끌리지 않음)
  });

  group('겹치는 번호 벌리기 (웹 mapStyle.test 와 같은 답)', () {
    test('떨어져 있으면 그대로', () {
      expect(spreadOverlaps(const [Offset(0, 0), Offset(100, 0)], 40), [Offset.zero, Offset.zero]);
    });
    test('겹친 셋은 가운데를 중심으로 40px 간격 한 줄로 (왼쪽 번호는 왼쪽에)', () {
      const pts = [Offset(10, 0), Offset(0, 0), Offset(5, 6), Offset(300, 300)];
      final out = spreadOverlaps(pts, 40);
      expect(pts[1] + out[1], const Offset(-35, 2));
      expect(pts[2] + out[2], const Offset(5, 2));
      expect(pts[0] + out[0], const Offset(45, 2));
      expect(out[3], Offset.zero);
    });
    test('벌린 번호가 옆 번호와 새로 겹치면 다시 한 줄로', () {
      const pts = [Offset(0, 0), Offset(10, 0), Offset(60, 0)]; // 0·10 을 벌리면 오른쪽 번호가 60 과 닿음
      final out = spreadOverlaps(pts, 40);
      final xs = [for (var i = 0; i < 3; i++) pts[i].dx + out[i].dx]..sort();
      expect(xs[1] - xs[0], closeTo(40, 0.01));
      expect(xs[2] - xs[1], closeTo(40, 0.01));
    });
  });
}
