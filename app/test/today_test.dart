// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/controllers/today_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/models/weather.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/widgets/today_card.dart';

import 'support.dart';

/// 첫 화면 "오늘 달리기 좋은 코스" (서버 GET /courses/today)
void main() {
  final three = [course(id: 2, name: '새별오름 둘레 코스', away: 2800), course(id: 5, name: '금오름 둘레 코스', away: 3000), course(id: 9, name: '산방산 둘레 코스')];

  test('응답 모양 읽기', () {
    final t = TodayCourses.fromJson({
      'level': 'good',
      'reason': '날씨가 좋아 오름 여러 개를 잇는 코스를 골랐어요.',
      'now': weatherJson()['now'],
      'items': [courseJson(id: 4, name: '잇기 코스')],
      'source': '날씨 © Open-Meteo (CC BY 4.0)',
    });
    expect(t.level, 'good');
    expect(t.items.single.name, '잇기 코스');
    expect(t.now.label, '구름 조금');
  });

  test('컨트롤러: 같은 위치는 한 번만, 위치가 바뀌면 다시, 날씨 없으면 숨김', () async {
    final api = FakeApi()..todayItems = three;
    final c = TodayController(api: api);
    expect(c.visible, isFalse);
    await c.load(33.4996, 126.5312);
    expect(c.visible, isTrue);
    expect(c.today!.items.length, 3);
    await c.load(33.4996, 126.5312);
    expect(api.todayCalls.length, 1);
    api.todayFail = true;
    await c.load(33.36, 126.35); // 내 위치로 바뀜 → 다시 부름, 실패하면 숨김
    expect(api.todayCalls.last, (33.36, 126.35));
    expect(c.visible, isFalse);
    api.todayFail = false;
    await c.load(33.36, 126.35, force: true);
    expect(c.visible, isTrue);
  });

  test('컨트롤러: 고른 코스가 없으면 숨김', () async {
    final c = TodayController(api: FakeApi());
    await c.load(33.4996, 126.5312);
    expect(c.today, isNotNull);
    expect(c.visible, isFalse);
  });

  Widget scope(FakeApi api, Widget child) => AppScope(
    api: api,
    history: MemorySearchHistoryStore(),
    marks: CourseMarksController(store: MemoryCourseMarksStore()),
    profile: ProfileController(store: MemoryProfileStore()),
    auth: AuthService.disabled(),
    child: MaterialApp(theme: buildTheme(), home: Scaffold(body: SingleChildScrollView(child: child))),
  );

  testWidgets('카드: 날씨 · 배지 · 까닭 · 코스 3개, 누르면 그 코스 (360 폭에서 넘치지 않음)', (tester) async {
    tester.view.physicalSize = const Size(360 * 3, 800 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final api = FakeApi()..todayItems = three;
    final c = TodayController(api: api);
    CourseSummary? opened;
    await tester.pumpWidget(scope(api, TodayCard(c: c, awayFrom: '제주시청', onOpen: (x) => opened = x)));
    expect(find.text('오늘 달리기 좋은 코스'), findsNothing); // 불러오기 전엔 아무것도 없음
    await c.load(33.4996, 126.5312);
    await tester.pumpAndSettle();
    expect(find.text('오늘 달리기 좋은 코스'), findsOneWidget);
    expect(find.text('구름 조금 13°'), findsOneWidget);
    expect(find.text('조심해서 달리기'), findsOneWidget);
    expect(find.text('바람이 강해 짧고 완만한 코스를 골랐어요.'), findsOneWidget);
    expect(find.textContaining('제주시청에서 2.8km'), findsOneWidget);
    expect(find.text('산방산 둘레 코스'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.tap(find.text('금오름 둘레 코스'));
    expect(opened?.id, 5);
  });

  testWidgets('카드: 글자를 크게(130%) 써도 긴 코스 이름이 두 줄로 다 보임', (tester) async {
    tester.view.physicalSize = const Size(360 * 3, 900 * 3);
    tester.view.devicePixelRatio = 3;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    const long = '가삿기 · 민 · 남좃은 잇기 코스';
    final api = FakeApi()..todayItems = [course(id: 1, name: long, away: 2800)];
    final c = TodayController(api: api);
    await tester.pumpWidget(scope(api, TodayCard(c: c, awayFrom: '제주시청', onOpen: (_) {})));
    await c.load(33.4996, 126.5312);
    await tester.pumpAndSettle();
    final name = tester.renderObject<RenderParagraph>(find.text(long));
    expect(name.didExceedMaxLines, isFalse); // "…" 로 잘리지 않음
    expect(tester.takeException(), isNull);
  });

  testWidgets('카드: 날씨를 못 받으면 숨김', (tester) async {
    final api = FakeApi()
      ..todayItems = three
      ..todayFail = true;
    final c = TodayController(api: api);
    await tester.pumpWidget(scope(api, TodayCard(c: c, awayFrom: '제주시청', onOpen: (_) {})));
    await c.load(33.4996, 126.5312);
    await tester.pumpAndSettle();
    expect(find.text('오늘 달리기 좋은 코스'), findsNothing);
    expect(find.text('새별오름 둘레 코스'), findsNothing);
  });
}
