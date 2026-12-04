// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/course_detail_controller.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/my_courses_controller.dart';
import 'package:jeju_hanbakwi/controllers/offline_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/offline.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/screens/course_detail_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';

import 'support.dart';

/// 오프라인 저장 — 받을 타일 · 용량 · 날짜 · 저장/지우기 · 인터넷 없을 때 저장본으로 열기
void main() {
  // 테스트 코스 길: 새별오름 근처 남북 2.2km
  const path = [
    [126.35, 33.36],
    [126.35, 33.38],
  ];

  group('받을 타일 (순수 함수)', () {
    test('제주시청 타일 번호 (웹 메르카토르)', () {
      expect(tileX(126.5312, 13), 6975);
      expect(tileY(33.4996, 13), 3286);
      // 확대 한 단계 = 두 배
      expect(tileX(126.5312, 14) ~/ 2, 6975);
    });

    test('코스 둘레 13~16단계, 낮은 단계부터, 상한 안', () {
      final tiles = tilesForPath(path);
      expect(tiles.length, lessThanOrEqualTo(offlineTileCap));
      expect(tiles.first.z, 13);
      expect(tiles.map((t) => t.z).toSet(), {13, 14, 15, 16});
      // 출발점 타일은 단계마다 들어 있음
      for (var z = 13; z <= 16; z++) {
        expect(tiles, contains(TileKey(z, tileX(126.35, z), tileY(33.36, z))));
      }
      expect(tiles.toSet().length, tiles.length); // 겹치지 않음
    });

    test('큰 코스는 가장 크게 확대한 단계부터 빼서 상한을 지킴', () {
      final big = tilesForPath(const [
        [126.2, 33.3],
        [126.4, 33.45],
      ]);
      expect(big.length, lessThanOrEqualTo(offlineTileCap));
      expect(big.map((t) => t.z).reduce((a, b) => a > b ? a : b), lessThan(16));
      expect(tilesForPath(const []), isEmpty);
    });

    test('타일 키·주소', () {
      const t = TileKey(15, 27900, 13150);
      expect(t.key, '15/27900/13150');
      expect(t.url, 'https://tile.openstreetmap.org/15/27900/13150.png');
    });
  });

  group('용량·날짜·지울 타일', () {
    test('용량 글자', () {
      expect(formatBytes(820), '820B');
      expect(formatBytes(51200), '50KB');
      expect(formatBytes(1468006), '1.4MB');
      expect(formatBytes(15 * 1024 * 1024), '15MB');
    });

    test('저장한 날짜 · 30일 지나면 오래됨', () {
      expect(formatSavedDate(DateTime(2026, 12, 3)), '2026. 12. 3.');
      expect(isStaleSave(DateTime(2026, 11, 1), DateTime(2026, 12, 3)), isTrue);
      expect(isStaleSave(DateTime(2026, 11, 20), DateTime(2026, 12, 3)), isFalse);
    });

    test('지울 타일: 다른 저장 코스가 쓰는 타일은 남김', () {
      final other = OfflineEntry(id: 2, savedAt: DateTime(2026), tiles: ['13/1/1'], bytes: 0, courseJson: courseJson(id: 2, withPath: true));
      expect(orphanTiles(['13/1/1', '13/1/2'], [other]), {'13/1/2'});
    });

    test('저장 목록 글: 되읽기, 깨진 글·항목은 건너뜀', () {
      final e = OfflineEntry(id: 3, savedAt: DateTime(2026, 12, 3, 9), tiles: ['13/1/1'], bytes: 1234, courseJson: courseJson(id: 3, withPath: true));
      final back = parseOfflineIndex(encodeOfflineIndex({3: e}));
      expect(back.keys, [3]);
      expect(back[3]!.course.name, '새별오름 둘레 코스');
      expect(back[3]!.course.path, isNotEmpty);
      expect(back[3]!.savedAt, DateTime(2026, 12, 3, 9));
      expect(parseOfflineIndex('깨진 글'), isEmpty);
      expect(parseOfflineIndex('[{"id": 1}]'), isEmpty);
      expect(parseOfflineIndex(null), isEmpty);
    });
  });

  group('OfflineController (가짜 API · 가짜 저장소)', () {
    late FakeApi api;
    late MemoryOfflineStore store;
    late List<TileKey> fetched;
    Object? failAt; // 이 번째(0부터) 타일에서 실패

    OfflineController make() => OfflineController(
      api: api,
      store: store,
      now: () => DateTime(2026, 12, 3),
      fetch: (t) async {
        if (failAt == fetched.length) throw Exception('네트워크 끊김');
        fetched.add(t);
        return List.filled(100, 7);
      },
    );

    setUp(() {
      api = FakeApi();
      store = MemoryOfflineStore();
      fetched = [];
      failAt = null;
    });

    test('저장: 코스 응답 + 타일(상한 안)을 받고 용량·날짜를 적음', () async {
      final c = make();
      final progress = <double>[];
      c.addListener(() => progress.add(c.progress(1) ?? -1));
      expect(await c.save(1), isTrue);
      final e = c.entry(1)!;
      expect(c.isSaved(1), isTrue);
      expect(e.savedAt, DateTime(2026, 12, 3));
      expect(e.tiles.length, fetched.length);
      expect(fetched.length, lessThanOrEqualTo(offlineTileCap));
      expect(e.bytes, fetched.length * 100 + utf8Length(courseJson(id: 1, withPath: true)));
      expect(store.entries.keys, [1]);
      expect(store.tiles.length, fetched.length);
      expect(c.progress(1), isNull); // 끝나면 진행률 없음
      expect(progress.where((p) => p > 0 && p < 1), isNotEmpty); // 중간 진행률을 알림
      // 지도는 저장한 타일이면 그림을, 아니면 null(→ 네트워크)
      final t = fetched.first;
      expect(c.savedTile(t.z, t.x, t.y), isNotNull);
      expect(c.savedTile(1, 0, 0), isNull);
    });

    test('같은 동네 코스는 타일을 나눠 쓰고, 지울 때 함께 쓰는 타일은 남김', () async {
      final c = make();
      await c.save(1);
      final first = fetched.length;
      await c.save(2); // 같은 출발점 → 이미 받은 타일은 다시 받지 않음
      expect(fetched.length, first);
      expect(c.entry(2)!.bytes, c.entry(1)!.bytes);
      await c.remove(1);
      expect(c.isSaved(1), isFalse);
      expect(store.tiles.length, first); // 2번이 쓰므로 남음
      await c.remove(2);
      expect(store.tiles, isEmpty);
      expect(store.entries, isEmpty);
    });

    test('타일을 받다 실패하면 받던 것을 치우고 안내 글, 다시 시도 가능', () async {
      failAt = 3;
      final c = make();
      expect(await c.save(1), isFalse);
      expect(c.isSaved(1), isFalse);
      expect(store.tiles, isEmpty);
      expect(c.error(1), contains('인터넷'));
      expect(c.isSaving(1), isFalse);
      failAt = null;
      expect(await c.save(1), isTrue);
      expect(c.error(1), isNull);
    });

    test('서버에 못 닿으면 저장하지 않고 서버 안내 글', () async {
      api.fail = true;
      final c = make();
      expect(await c.save(1), isFalse);
      expect(c.error(1), contains('서버에 연결할 수 없어요'));
      expect(fetched, isEmpty);
    });

    test('다시 켜면 저장소에서 목록·타일을 불러옴, 저장소가 깨져도 죽지 않음', () async {
      await make().save(1);
      final again = make();
      await again.load();
      expect(again.isSaved(1), isTrue);
      expect(again.entries.single.course.id, 1);
      final t = fetched.first;
      expect(again.savedTile(t.z, t.x, t.y), isNotNull);
      final broken = OfflineController(api: api, store: _BrokenStore(), fetch: (_) async => const []);
      await broken.load();
      expect(broken.entries, isEmpty);
    });

    test('30일 지나면 오래됨', () async {
      var now = DateTime(2026, 12, 3);
      final c = OfflineController(api: api, store: store, now: () => now, fetch: (_) async => const [1]);
      await c.save(1);
      expect(c.isStale(1), isFalse);
      now = DateTime(2027, 1, 5);
      expect(c.isStale(1), isTrue);
    });
  });

  group('인터넷이 없을 때', () {
    Future<OfflineController> savedOne(FakeApi api) async {
      final o = OfflineController(api: api, store: MemoryOfflineStore(), now: () => DateTime(2026, 12, 3), fetch: (_) async => const [1, 2]);
      await o.save(1);
      return o;
    }

    test('코스 상세: 서버에 못 닿으면 저장본으로, 저장한 날짜를 알려 줌', () async {
      final api = FakeApi();
      final o = await savedOne(api);
      api.fail = true;
      final c = CourseDetailController(api: api, courseId: 1, offline: o);
      await c.load();
      expect(c.course?.id, 1);
      expect(c.course?.path, isNotEmpty);
      expect(c.offlineSavedAt, DateTime(2026, 12, 3));
      expect(c.error, isNull);
    });

    test('코스 상세: 저장 안 된 코스는 지금처럼 오류, 서버가 되면 저장본 표시 없음', () async {
      final api = FakeApi();
      final o = await savedOne(api);
      final online = CourseDetailController(api: api, courseId: 1, offline: o);
      await online.load();
      expect(online.offlineSavedAt, isNull);
      api.fail = true;
      final c = CourseDetailController(api: api, courseId: 2, offline: o);
      await c.load();
      expect(c.course, isNull);
      expect(c.error, contains('서버에 연결할 수 없어요'));
    });

    test('내 코스: 서버에 못 닿으면 즐겨찾기를 저장본으로 채우고, 저장한 코스 묶음', () async {
      final api = FakeApi(courses: [course(id: 1)]);
      final o = await savedOne(api);
      api.fail = true;
      final marks = CourseMarksController(store: MemoryCourseMarksStore((fav: [1, 5], ran: [])));
      await marks.load();
      final c = MyCoursesController(api: api, marks: marks, offline: o);
      await c.load();
      expect(c.error, isNotNull);
      expect(c.favItems.map((x) => x.id), [1]); // 5번은 저장본이 없어 빠짐
      expect(c.savedItems.map((x) => x.id), [1]);
    });
  });

  group('화면', () {
    Widget app(FakeApi api, OfflineController o, int id) => AppScope(
      api: api,
      history: MemorySearchHistoryStore(),
      marks: CourseMarksController(store: MemoryCourseMarksStore()),
      profile: ProfileController(store: MemoryProfileStore()),
      auth: AuthService.disabled(),
      offline: o,
      child: MaterialApp(theme: buildTheme(), home: CourseDetailScreen(courseId: id)),
    );

    void wideView(WidgetTester tester) {
      tester.view.physicalSize = const Size(1800, 6500);
      tester.view.devicePixelRatio = 2.6;
      addTearDown(tester.view.reset);
    }

    testWidgets('코스 상세: 오프라인 저장 → 저장됨 · 용량 · 지우기', (tester) async {
      wideView(tester);
      final api = FakeApi();
      final o = OfflineController(api: api, store: MemoryOfflineStore(), now: () => DateTime(2026, 12, 3), fetch: (_) async => List.filled(2048, 1));
      await tester.pumpWidget(app(api, o, 1));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.text('오프라인 저장'), findsOneWidget);
      await tester.tap(find.text('오프라인 저장'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.textContaining('저장됨 ·'), findsOneWidget);
      expect(find.textContaining('KB · 2026. 12. 3.'), findsOneWidget);
      await tester.tap(find.text('지우기'));
      await tester.pump();
      expect(find.text('오프라인 저장'), findsOneWidget);
      expect(o.isSaved(1), isFalse);
    });

    testWidgets('코스 상세: 인터넷이 없으면 저장본으로 열고 맨 위에 알림', (tester) async {
      wideView(tester);
      final api = FakeApi();
      final o = OfflineController(api: api, store: MemoryOfflineStore(), now: () => DateTime(2026, 12, 3), fetch: (_) async => const [1]);
      await o.save(1);
      api.fail = true;
      await tester.pumpWidget(app(api, o, 1));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.text('오프라인 저장본이에요 (2026. 12. 3. 저장)'), findsOneWidget);
      expect(find.text('예상 시간'), findsOneWidget);
    });
  });
}

/// 열리지 않는 저장소 (권한 문제 등)
class _BrokenStore extends MemoryOfflineStore {
  @override
  Future<Map<int, OfflineEntry>> load() async => throw Exception('못 읽음');
}
