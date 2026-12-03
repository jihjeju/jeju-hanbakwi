// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
import 'dart:convert';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:jeju_hanbakwi/api/api_client.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/artrun_controller.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/format.dart';
import 'package:jeju_hanbakwi/locate.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/screens/artrun_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';

import 'support.dart';

/// 아트런 — 문구 · 서버 주소 · 컨트롤러 · 화면 (서버 없이)
void main() {
  test('완성도·차도 말과 이름 (웹 lib/artrun.ts 와 같음)', () {
    expect(artScoreLabel(85), '또렷해요');
    expect(artScoreLabel(70), '알아볼 만해요');
    expect(artScoreLabel(40), '조금 뭉개져요');
    expect(artRoadLabel(12), (text: '차도 12%', caution: false));
    expect(artRoadLabel(35).caution, isTrue);
    expect(artrunName('귤', '제주시 연동·노형', 2), '아트런 귤 · 제주시 연동·노형 2안');
  });

  test('주소: 도형·단어면 /artrun, 없으면 /artrun/random (exclude 함께)', () async {
    final seen = <Uri>[];
    final api = ApiClient(
      baseUrl: 'http://x',
      client: MockClient((req) async {
        seen.add(req.url);
        return http.Response.bytes(
          utf8.encode('{"shape":{"key":"gyul","name":"귤","words":[],"outline":[[0,0],[1,1]]},"zone":{"key":"a","name":"가","lat":33.5,"lng":126.5},"candidates":[],"source":"s"}'),
          200,
        );
      }),
    );
    await api.getArtrun(exclude: 'heart', zone: 'a');
    await api.getArtrun(word: ' 감귤 ', exclude: 'heart');
    await api.getArtrun(shape: 'gyul');
    expect(seen[0].path, '/artrun/random');
    expect(seen[0].queryParameters, {'zone': 'a', 'exclude': 'heart'});
    expect(seen[1].path, '/artrun');
    expect(seen[1].queryParameters, {'word': '감귤'});
    expect(seen[2].queryParameters, {'shape': 'gyul'});
  });

  Future<Position> here() async => (lat: 33.499612345, lng: 126.531249);
  Future<Position> denied() async => throw const LocateException('위치 권한이 꺼져 있어요.');

  test('컨트롤러: 내 위치 끄고 만들기 → 시내 코스, 다시 만들기는 지금 도형을 빼고, 후보 고르기', () async {
    final api = FakeApi();
    final c = ArtrunController(api: api, locate: here);
    expect(c.run, isNull);
    await c.make();
    expect(c.run!.shape.key, 'gyul');
    c.pick(3);
    expect(c.candidate!.bigRoadPct, 35);
    await c.make();
    expect(api.artCalls.last['exclude'], 'gyul');
    expect(c.run!.shape.key, 'heart');
    expect(c.picked, 1); // 새 도형이면 첫 후보부터
  });

  test('컨트롤러: 내 위치 켜고 만들기 → 내 위치(약 10m 단위)에서 출발', () async {
    final api = FakeApi();
    final c = ArtrunController(api: api, locate: here);
    await c.toggleMine();
    expect(c.useMine, isTrue);
    expect(c.position, (lat: 33.4996, lng: 126.5312));
    await c.make();
    expect(api.artCalls.last['near'], '33.4996,126.5312');
    expect(c.run!.zone.name, '내 위치');
    expect(c.candidate!.bigRoadPct, isNull);
    await c.toggleMine(); // 끄면 다시 시내 코스
    await c.make();
    expect(api.artCalls.last.containsKey('near'), isFalse);
  });

  test('컨트롤러: 위치를 못 찾으면 안내하고 만들기를 막음', () async {
    final c = ArtrunController(api: FakeApi(), locate: denied);
    await c.toggleMine();
    expect(c.locateError, '위치 권한이 꺼져 있어요.');
    expect(c.canMake, isFalse);
  });

  test('컨트롤러: 서버가 꺼져 있으면 오류', () async {
    final c = ArtrunController(api: FakeApi(fail: true), locate: here);
    await c.make();
    expect(c.error, isNotNull);
    expect(c.run, isNull);
  });

  test('내 위치 줄이기 · 차도 비율 모름', () {
    expect(roundPosition(33.499612345, 126.531249), (lat: 33.4996, lng: 126.5312));
    expect(artRoadLabel(null), (text: '차도 비율 확인 안 됨', caution: false));
  });

  Future<void> pumpScreen(WidgetTester tester, FakeApi api) async {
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
        locateFn: here,
        child: MaterialApp(theme: buildTheme(), home: const ArtrunScreen()),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
  }

  testWidgets('화면: 처음엔 안내 → 만들기 → 후보 3개 · 차도 조심 → 내 위치 켜고 만들기', (tester) async {
    final api = FakeApi();
    await pumpScreen(tester, api);
    expect(find.textContaining('아트런 만들기를 눌러 보세요'), findsOneWidget);
    expect(find.byType(TextField), findsNothing); // 검색 칸 없음
    await tester.tap(find.text('아트런 만들기'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('귤 아트런'), findsOneWidget);
    expect(find.textContaining('완성도 85%'), findsOneWidget);
    expect(find.textContaining('차도 35% · 인도로 달리세요'), findsOneWidget);
    expect(find.text('GPX 내보내기'), findsOneWidget);
    await tester.tap(find.text('내 위치'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.textContaining('내 위치에서 출발해'), findsOneWidget);
    await tester.tap(find.text('아트런 만들기'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(api.artCalls.last['near'], '33.4996,126.5312');
    expect(find.textContaining('차도 비율 확인 안 됨'), findsWidgets);
  });

  testWidgets('화면: 서버가 꺼져 있으면 오류 글', (tester) async {
    await pumpScreen(tester, FakeApi(fail: true));
    await tester.tap(find.text('아트런 만들기'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.textContaining('서버에 연결할 수 없어요'), findsOneWidget);
  });
}
