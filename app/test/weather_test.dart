// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/controllers/weather_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/models/weather.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/weather.dart';
import 'package:jeju_hanbakwi/widgets/weather_card.dart';

import 'support.dart';

/// 오늘 달리기 날씨 — 웹 weather.test.ts 와 같은 글
void main() {
  test('글: 시각·온도·바람·강수·판단 배지', () {
    expect(hourLabel('2026-12-03T16:00'), '16시');
    expect(hourLabel('2026-12-04T00:00'), '내일 0시');
    expect(formatTemp(12.5), '13°');
    expect(formatTemp(null), '-');
    expect(formatWind(6.2, 11), '초속 6m (돌풍 11m)');
    expect(formatWind(6.2, 8), '초속 6m');
    expect(formatWind(null), '-');
    expect(formatRain(30), '30%');
    expect(formatRain(null), '-');
    expect(runLevelLabel('good'), '달리기 좋음');
    expect(runLevelLabel('bad'), '오늘은 쉬어요');
    expect(runLevelLabel('caution'), '조심해서 달리기');
  });

  test('응답 모양 읽기: 모르는 값(null)은 그대로', () {
    final w = Weather.fromJson(weatherJson());
    expect(w.now.temp, 12.6);
    expect(w.now.rainProb, isNull);
    expect(w.hours.length, 6);
    expect(w.hours.first.rainProb, 32);
    expect(w.level, 'caution');
  });

  test('컨트롤러: 출발점 위치로 불러오고, 실패하면 오류 글', () async {
    final api = FakeApi();
    final c = WeatherController(api: api, lat: 33.46, lng: 126.52);
    await c.load();
    expect(api.weatherCalls.single, (33.46, 126.52));
    expect(c.loading, isFalse);
    expect(c.weather?.level, 'caution');
    api.weatherFail = true;
    await c.load();
    expect(c.error, contains('날씨'));
  });

  Widget scope(FakeApi api, Widget child) => AppScope(
    api: api,
    history: MemorySearchHistoryStore(),
    marks: CourseMarksController(store: MemoryCourseMarksStore()),
    profile: ProfileController(store: MemoryProfileStore()),
    auth: AuthService.disabled(),
    child: MaterialApp(theme: buildTheme(), home: Scaffold(body: SingleChildScrollView(child: child))),
  );

  testWidgets('카드: 지금 날씨 · 판단 · 6시간 (360 폭에서 넘치지 않음)', (tester) async {
    tester.view.physicalSize = const Size(360 * 3, 800 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(scope(FakeApi(), const WeatherCard(lat: 33.46, lng: 126.52)));
    expect(find.text('날씨를 불러오는 중이에요...'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(find.text('13°'), findsOneWidget);
    expect(find.text('구름 조금 · 체감 10°'), findsOneWidget);
    expect(find.text('조심해서 달리기'), findsOneWidget);
    expect(find.text('초속 6m (돌풍 11m)'), findsOneWidget);
    expect(find.textContaining('바람막이'), findsOneWidget);
    expect(find.text('16시'), findsOneWidget);
    expect(find.text('21시'), findsOneWidget);
    expect(find.text('날씨 © Open-Meteo (CC BY 4.0)'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('카드: 서버가 안 되면 안내 + 다시 시도', (tester) async {
    final api = FakeApi()..weatherFail = true;
    await tester.pumpWidget(scope(api, const WeatherCard(lat: 33.46, lng: 126.52)));
    await tester.pumpAndSettle();
    expect(find.text('지금은 날씨를 불러오지 못했어요.'), findsOneWidget);
    api.weatherFail = false;
    await tester.tap(find.text('다시 시도'));
    await tester.pumpAndSettle();
    expect(find.text('조심해서 달리기'), findsOneWidget);
    expect(api.weatherCalls.length, 2);
  });

  group('일출·일몰 한 줄 (웹 weather.test.ts 와 같은 답)', () {
    const sun = SunTimes(sunrise: '2026-12-03T07:22', sunset: '2026-12-03T17:32');

    test('제주 시각은 기기 시간대와 상관없이 UTC+9', () {
      expect(jejuNow(DateTime.utc(2026, 12, 3, 6, 20, 45)), '2026-12-03T15:20');
      expect(jejuNow(DateTime.utc(2026, 12, 3, 15, 30)), '2026-12-04T00:30');
    });

    test('해 지기 전: 예상 시간을 빼고 출발 시각', () {
      final line = sunLine(sun, 52, '2026-12-03T14:00')!;
      expect(line.text, '일몰 17:32 · 이 코스는 예상 시간으로 16:40 전에 출발하세요');
      expect(line.dark, isFalse);
    });

    test('늦음 · 해가 짐 · 해 뜨기 전 · 아주 긴 코스 · 자료 없음', () {
      expect(sunLine(sun, 52, '2026-12-03T16:50')!.text, '일몰 17:32 · 지금 출발하면 해가 진 뒤에 끝나요 — 불빛을 챙기세요');
      expect(sunLine(sun, 52, '2026-12-03T17:32')!.text, '일몰 17:32 · 해가 졌어요 — 밝은 옷·불빛을 챙기세요');
      expect(sunLine(sun, 52, '2026-12-04T00:10')!.dark, isTrue);
      expect(sunLine(sun, 52, '2026-12-03T06:00')!.text, contains('일출 07:22'));
      expect(sunLine(sun, 700, '2026-12-03T08:00')!.dark, isTrue);
      expect(sunLine(null, 52, '2026-12-03T14:00'), isNull);
    });

    test('응답의 sun 읽기: 없거나 모양이 다르면 null', () {
      expect(Weather.fromJson(weatherJson()).sun?.sunset, '2026-12-03T17:32');
      expect(Weather.fromJson({...weatherJson(), 'sun': null}).sun, isNull);
      expect(Weather.fromJson({...weatherJson(), 'sun': {'sunrise': 1}}).sun, isNull);
      final old = weatherJson()..remove('sun'); // 옛 서버
      expect(Weather.fromJson(old).sun, isNull);
    });

    testWidgets('카드: 예상 시간을 주면 해 한 줄, 안 주면 없음', (tester) async {
      await tester.pumpWidget(scope(FakeApi(), WeatherCard(lat: 33.46, lng: 126.52, minutes: 52, clock: () => '2026-12-03T14:00')));
      await tester.pumpAndSettle();
      expect(find.text('일몰 17:32 · 이 코스는 예상 시간으로 16:40 전에 출발하세요'), findsOneWidget);
      await tester.pumpWidget(scope(FakeApi(), const WeatherCard(lat: 33.46, lng: 126.52)));
      await tester.pumpAndSettle();
      expect(find.textContaining('일몰'), findsNothing);
    });
  });
}
