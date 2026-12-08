import 'dart:async';
import 'dart:convert';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:jeju_hanbakwi/api/api_client.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/course_detail_controller.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/controllers/run_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/format.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/run.dart';
import 'package:jeju_hanbakwi/run_device.dart';
import 'package:jeju_hanbakwi/screens/course_detail_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';

import 'support.dart';

/// 음성·진동을 하지 않는 가짜 휴대폰
class _SilentDevice implements RunDevice {
  @override
  Future<void> speak(String text) async {}
  @override
  Future<void> vibrate() async {}
}

/// 짧게 달리기 — 코스를 출발점에서 갔다 돌아오는 왕복으로 줄여 달리기 (docs/api.md "GET /courses/{id}/short")
void main() {
  test('Course: short_options · short_km 읽기, 옛 응답(칸 없음)은 원래 코스 · 후보 없음', () {
    final json = courseJson(withPath: true)..['short_options'] = [shortOptionJson(3)];
    final c = Course.fromJson(json);
    expect(c.shortKm, isNull);
    expect(c.shortOptions.single.km, 3);
    expect(c.shortOptions.single.difficulty, '쉬움');
    expect(c.shortOptions.single.distanceM, 3000);
    final old = Course.fromJson(courseJson(withPath: true));
    expect(old.shortOptions, isEmpty);
    final short = Course.fromJson(shortCourseJson(km: 2));
    expect(short.shortKm, 2);
    expect(short.path.first, short.path.last); // 출발점 = 도착점
  });

  test('getShortCourse: /courses/{id}/short?km=', () async {
    late Uri asked;
    final api = ApiClient(
      baseUrl: 'http://api',
      client: MockClient((req) async {
        asked = req.url;
        return http.Response.bytes(utf8.encode(jsonEncode(shortCourseJson(id: 7, km: 3))), 200,
            headers: {'content-type': 'application/json'});
      }),
    );
    final c = await api.getShortCourse(7, 3);
    expect(asked.path, '/courses/7/short');
    expect(asked.queryParameters, {'km': '3'});
    expect(c.shortKm, 3);
    expect(c.distanceM, 3000);
  });

  group('줄인 코스로 달리기 (가짜 위치 흐름)', () {
    const lng0 = 126.35, lat0 = 33.36;
    const step = 0.0005; // 위도 0.0005도 ≈ 55.6m
    late StreamController<Fix> gps;
    late DateTime clock;
    late List<int> completedIds;
    late RunController c;

    setUp(() {
      gps = StreamController<Fix>();
      clock = DateTime(2026, 12, 8, 7);
      completedIds = [];
      // 2km 왕복: 북쪽으로 1km 갔다가 같은 길로 돌아옴
      c = RunController(
        course: Course.fromJson(shortCourseJson(id: 7, km: 2)),
        track: () => gps.stream,
        device: _SilentDevice(),
        onCompleted: completedIds.add,
        now: () => clock,
      );
    });
    tearDown(() => c.dispose());

    Future<void> moveTo(double lat) async {
      clock = clock.add(const Duration(seconds: 10));
      gps.add((at: <double>[lng0, lat], time: clock));
      await Future<void>.delayed(Duration.zero);
    }

    test('반환점까지 갔다 돌아오면 완주, 원래 코스의 ✓ 완주는 찍지 않음', () async {
      c.startRun();
      await moveTo(lat0);
      for (var i = 1; i <= 18; i++) {
        await moveTo(lat0 + step * i); // 18 × 55.6m ≈ 1001m (반환점)
      }
      expect(c.pathIndex, 1); // 반환점을 밟아 돌아오는 구간으로
      for (var i = 17; i >= 0; i--) {
        await moveTo(lat0 + step * i);
      }
      expect(c.offCourse, isFalse);
      c.finish();
      expect(c.completed, isTrue);
      expect(completedIds, isEmpty);
    });

    test('가는 길만 달리고 끝내면 완주 아님 (코스 점은 다 지나도 거리가 모자람)', () async {
      c.startRun();
      await moveTo(lat0);
      for (var i = 1; i <= 18; i++) {
        await moveTo(lat0 + step * i);
      }
      expect(c.lapRatio, greaterThan(0.9));
      c.finish();
      expect(c.completed, isFalse);
    });
  });

  test('끝낸 뒤 요약 글: 줄인 코스는 원래 코스 완주를 찍지 않는다고 알림', () {
    expect(runResultText(completed: true, lapRatio: 1, shortKm: 3), contains('3km 왕복 완주했어요'));
    expect(runResultText(completed: true, lapRatio: 1, shortKm: 3), contains('찍지 않아요'));
    expect(runResultText(completed: false, lapRatio: 0.5, shortKm: 3), contains('(코스 길 50%)'));
    expect(runResultText(completed: true, lapRatio: 1), contains('✓ 완주를 찍었어요'));
  });

  test('달리는 중 글: 줄인 코스는 "코스 길" · 반환점 안내, 원래 코스는 "한 바퀴"', () {
    expect(lapText(0.42, 3), '코스 길 42%');
    expect(lapText(0.42, null), '한 바퀴 42%');
    expect(finishHint(3), contains('반환점까지 갔다가 돌아오면'));
    expect(finishHint(null), '코스 어디서든 한 바퀴 돌면 완주예요');
  });

  test('shortLabel', () {
    expect(shortLabel(3), '3km 왕복');
  });

  group('CourseDetailController 짧게 달리기', () {
    test('고르면 줄인 코스를 받아 shown 으로, 다시 고르면 기억한 것, null 이면 원래 코스', () async {
      final api = FakeApi()..withShort = true;
      final c = CourseDetailController(api: api, courseId: 1);
      await c.load();
      expect(c.shown!.shortKm, isNull);
      expect(c.course!.shortOptions.map((o) => o.km), [2, 3]);

      c.hover(500);
      final pending = c.chooseShort(2);
      expect(c.shortLoading, isTrue);
      expect(c.hoverM, isNull); // 길이 바뀌어 가리킨 지점은 지움
      await pending;
      expect(c.shortLoading, isFalse);
      expect(c.shown!.shortKm, 2);
      expect(c.shown!.distanceM, 2000);

      await c.chooseShort(null);
      expect(c.shown!.shortKm, isNull);
      await c.chooseShort(2);
      expect(api.shortCalls, [2]); // 두 번째는 서버에 묻지 않음
      expect(c.shown!.shortKm, 2);
    });

    test('못 받으면 원래 코스로 돌아가고 까닭을 남김', () async {
      final api = FakeApi()
        ..withShort = true
        ..shortFail = true;
      final c = CourseDetailController(api: api, courseId: 1);
      await c.load();
      await c.chooseShort(3);
      expect(c.shortKm, isNull);
      expect(c.shown!.shortKm, isNull);
      expect(c.shortError, contains('짧은 코스를 받지 못했어요'));
      expect(c.shortLoading, isFalse);
    });
  });

  group('코스 상세 화면 짧게 달리기', () {
    Future<void> pumpDetail(WidgetTester tester, FakeApi api) async {
      tester.view.physicalSize = const Size(1800, 6500);
      tester.view.devicePixelRatio = 2.6;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        AppScope(
          api: api,
          history: MemorySearchHistoryStore(),
          marks: CourseMarksController(store: MemoryCourseMarksStore()),
          profile: ProfileController(store: MemoryProfileStore()),
          auth: AuthService.disabled(),
          child: MaterialApp(theme: buildTheme(), home: const CourseDetailScreen(courseId: 1)),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
    }

    testWidgets('평소 한 줄(지금 고른 것) → 누르면 펼침 → 고르면 줄인 코스로 바뀌고 다시 한 줄', (tester) async {
      await pumpDetail(tester, FakeApi()..withShort = true);
      expect(find.text('짧게 달리기'), findsOneWidget);
      expect(find.text('원래 4.8km · 보통 · 오르막 96m'), findsOneWidget);
      expect(find.text('2.0km · 쉬움 · 오르막 10m'), findsNothing); // 접혀 있음
      expect(find.text('달리기 시작'), findsOneWidget);

      await tester.tap(find.text('원래 4.8km · 보통 · 오르막 96m'));
      await tester.pump();
      // 펼친 목록: 거리 짧은 순 한 줄에 하나(2km → 3km → 원래), 지금 고른 원래 코스에 ✓
      final row2 = find.byKey(const ValueKey('short-row-2'));
      final row3 = find.byKey(const ValueKey('short-row-3'));
      final rowOrig = find.byKey(const ValueKey('short-row-0'));
      expect(row2, findsOneWidget);
      expect(tester.getTopLeft(row2).dy, lessThan(tester.getTopLeft(row3).dy));
      expect(tester.getTopLeft(row3).dy, lessThan(tester.getTopLeft(rowOrig).dy));
      expect(tester.getTopLeft(row2).dx, tester.getTopLeft(rowOrig).dx); // 열 맞춤
      expect(find.descendant(of: row2, matching: find.text('오르막 10m')), findsOneWidget);
      expect(find.descendant(of: rowOrig, matching: find.byIcon(Icons.check)), findsOneWidget);
      expect(find.descendant(of: row2, matching: find.byIcon(Icons.check)), findsNothing);

      await tester.tap(row2);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.text('2.0km · 쉬움 · 오르막 10m'), findsOneWidget); // 한 줄이 고른 것으로
      expect(row3, findsNothing); // 다시 접힘
      expect(find.text('원래 4.8km · 보통 · 오르막 96m'), findsNothing);
      expect(find.text('달리기 시작 · 2km 왕복'), findsOneWidget);
      expect(find.text('10m'), findsOneWidget); // 오르막 합계 칸
      expect(find.text('쉬움'), findsWidgets); // 맨 위 난이도 배지도 줄인 코스 것

      await tester.tap(find.text('2.0km · 쉬움 · 오르막 10m'));
      await tester.pump();
      await tester.tap(rowOrig);
      await tester.pump();
      expect(find.text('달리기 시작'), findsOneWidget);
      expect(find.text('96m'), findsOneWidget);
    });

    testWidgets('후보가 없는 코스(짧은 코스 · 옛 서버)는 칸을 숨김', (tester) async {
      await pumpDetail(tester, FakeApi());
      expect(find.text('짧게 달리기'), findsNothing);
      expect(find.text('달리기 시작'), findsOneWidget);
    });

    testWidgets('줄인 코스를 못 받으면 안내 글, 원래 코스 그대로', (tester) async {
      await pumpDetail(tester, FakeApi()
        ..withShort = true
        ..shortFail = true);
      await tester.tap(find.text('원래 4.8km · 보통 · 오르막 96m'));
      await tester.pump();
      await tester.tap(find.byKey(const ValueKey('short-row-3')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.textContaining('짧은 코스를 받지 못했어요'), findsOneWidget);
      expect(find.text('달리기 시작'), findsOneWidget);
    });
  });
}
