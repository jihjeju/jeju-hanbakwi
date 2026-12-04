// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/controllers/oreum_stamps_controller.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/models/oreum_point.dart';
import 'package:jeju_hanbakwi/stamps.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/widgets/oreum_stamps.dart';

import 'support.dart';

const points = [
  OreumPoint(id: 1, name: '새별오름', lat: 33.3663, lng: 126.3577),
  OreumPoint(id: 2, name: '이달봉', lat: 33.3721, lng: 126.3437),
  OreumPoint(id: 3, name: '다랑쉬오름', lat: 33.4777, lng: 126.8183),
  OreumPoint(id: 4, name: '알오름', lat: 33.3, lng: 126.3), // 이름이 같은 오름이 두 곳
  OreumPoint(id: 5, name: '알오름', lat: 33.45, lng: 126.9),
];

/// 도장 계산에 쓰는 칸만 다른 완주 코스 (지나는 오름 이름·위치)
CourseSummary run(int id, List<(String, double, double)> via) {
  final j = courseJson(id: id, name: '코스$id', via: [for (final v in via) v.$1]);
  j['via_oreums'] = [for (final v in via) {'name': v.$1, 'lat': v.$2, 'lng': v.$3}];
  return CourseSummary.fromJson(j);
}

(String, double, double) at(OreumPoint p) => (p.name, p.lat, p.lng);

void main() {
  group('오름 도장판 (웹 stamps.test.ts 와 같은 답)', () {
    test('완주가 없으면 도장 0개, 모든 오름이 옅은 점', () {
      final b = stampBoard(points, []);
      expect(b.stamps, isEmpty);
      expect(b.rest.length, 5);
      expect(b.total, 5);
    });

    test('완주 코스가 지나는 오름마다 도장, 나머지는 옅은 점 (도장은 이름순)', () {
      final b = stampBoard(points, [run(10, [at(points[1]), at(points[0])])]);
      expect(b.stamps.map((s) => s.oreum.name), ['새별오름', '이달봉']);
      expect(b.rest.map((p) => p.id), [3, 4, 5]);
    });

    test('한 오름을 여러 코스로 지나면 도장은 하나, 코스는 모두 · 같은 코스 두 번은 한 번', () {
      final c = run(10, [at(points[0])]);
      final b = stampBoard(points, [c, run(11, [at(points[0]), at(points[1])]), c]);
      expect(b.stamps.length, 2);
      expect(b.stamps.first.courses.map((c) => c.id), [10, 11]);
    });

    test('이름이 같은 오름은 가까운 쪽에만, 1km 밖·목록에 없는 오름에는 안 찍음', () {
      expect(stampBoard(points, [run(10, [('알오름', 33.4501, 126.9001)])]).stamps.map((s) => s.oreum.id), [5]);
      expect(stampBoard(points, [run(10, [('새별오름', 33.5, 126.5), ('없는오름', 33.3, 126.3)])]).stamps, isEmpty);
    });

    test('점 목록에 같은 오름이 두 번 와도 N 은 한 번만', () {
      expect(stampBoard([...points, points[0]], []).total, 5);
    });
  });

  test('컨트롤러: 점을 불러오고, 실패하면 오류 · 같은 도장을 다시 누르면 닫힘', () async {
    final api = FakeApi();
    final c = OreumStampsController(api: api);
    await c.load();
    expect(c.loading, isFalse);
    expect(c.points?.length, 2);
    c.pick(1);
    expect(c.pickedId, 1);
    c.pick(1);
    expect(c.pickedId, isNull);
    api.pointsFail = true;
    await c.load();
    expect(c.error, isNotNull);
    c.dispose();
  });

  Future<OreumStampsController> pump(WidgetTester tester, FakeApi api, List<CourseSummary> ran, {List<CourseSummary>? opened}) async {
    tester.view.physicalSize = const Size(360 * 3, 1400 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final c = OreumStampsController(api: api);
    addTearDown(c.dispose);
    await tester.pumpWidget(MaterialApp(
      theme: buildTheme(),
      home: Scaffold(
        body: SingleChildScrollView(child: OreumStamps(controller: c, ran: ran, coursesLoading: false, onOpen: (x) => opened?.add(x))),
      ),
    ));
    expect(find.text('도장 지도를 불러오는 중이에요...'), findsOneWidget);
    await c.load();
    await tester.pump();
    return c;
  }

  testWidgets('완주 0개: 진행 "2개 중 0개" + 빈 안내', (tester) async {
    await pump(tester, FakeApi(), []);
    expect(find.textContaining('제주 오름 2개 중'), findsOneWidget);
    expect(find.textContaining('코스를 완주하면 여기에 도장이 찍혀요'), findsOneWidget);
    expect(find.byType(StampMark), findsNothing);
  });

  testWidgets('도장: 이름 칩을 누르면 지나는 완주 코스, 코스를 누르면 상세로 (360 폭 넘침 없음)', (tester) async {
    final opened = <CourseSummary>[];
    final c = await pump(tester, FakeApi(), [course(id: 7, name: '새별오름 둘레 코스')], opened: opened);
    expect(find.byType(StampMark), findsOneWidget);
    expect(find.text('도장을 누르면 그 오름을 지나는 완주 코스를 볼 수 있어요.'), findsOneWidget);
    await tester.tap(find.text('새별오름'));
    await tester.pump();
    expect(find.textContaining('지나는 완주 코스 1개'), findsOneWidget);
    await tester.tap(find.text('새별오름 둘레 코스'));
    expect(opened.single.id, 7);
    // 지도 위 도장을 눌러도 닫히고 열림
    await tester.tap(find.byType(StampMark));
    await tester.pump(const Duration(milliseconds: 600)); // 지도는 두 번 누르기(확대)를 기다렸다가 한 번 누름을 넘김
    expect(c.pickedId, isNull);
    expect(find.textContaining('지나는 완주 코스 1개'), findsNothing);
    await tester.tap(find.byType(StampMark));
    await tester.pump(const Duration(milliseconds: 600));
    expect(c.pickedId, 1);
    expect(tester.takeException(), isNull);
  });

  testWidgets('서버 오류: 이 칸에만 안내 + 다시 시도', (tester) async {
    final api = FakeApi()..pointsFail = true;
    await pump(tester, api, []);
    expect(find.textContaining('오름 위치를 불러오지 못했어요'), findsOneWidget);
    api.pointsFail = false;
    await tester.tap(find.text('다시 시도'));
    await tester.pump();
    await tester.pump();
    expect(api.pointsCalls, 2);
    expect(find.textContaining('제주 오름 2개 중'), findsOneWidget);
  });
}
