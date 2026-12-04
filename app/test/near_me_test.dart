// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/controllers/courses_controller.dart';
import 'package:jeju_hanbakwi/format.dart';
import 'package:jeju_hanbakwi/locate.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/search_history.dart';

import 'support.dart';

/// 거리 기준: 처음엔 제주시청, 지도 ◎ 로 내 위치를 켜면 내 위치 · 정렬 메뉴는 목록 제목 줄 오른쪽 끝
void main() {
  final courses = [for (var i = 1; i <= 3; i++) course(id: i, name: '코스 $i', away: 1000 + i)];

  test('처음엔 제주시청 기준(위치를 묻지 않음), 내 위치를 켜면 그 위치(약 10m 단위)로 거리를 잼', () async {
    final api = FakeApi(courses: courses);
    var asked = 0;
    final c = CoursesController(api: api, locate: () async {
      asked++;
      return (lat: 33.366012, lng: 126.357049); // 새별오름 근처
    });
    await c.start();
    expect(asked, 0); // 켜기 전에는 휴대폰 위치를 읽지 않음
    expect(api.calls.single, containsPair('lat', defaultPosition.lat));
    expect(c.usingMyPosition, isFalse);
    expect(c.baseText, startsWith('거리는 제주시청 기준이에요.'));
    expect(await c.locateMe(), (lat: 33.366, lng: 126.357));
    expect(api.calls.last, containsPair('lat', 33.366));
    expect(api.calls.last, containsPair('lng', 126.357));
    expect(c.usingMyPosition, isTrue);
    expect(c.base.label, '내 위치');
    expect(c.baseText, '거리는 내 위치 기준이에요.');
  });

  test('제주도 밖이거나 위치를 못 찾으면 제주시청 기준 + 까닭', () async {
    final seoul = CoursesController(api: FakeApi(courses: courses), locate: () async => (lat: 37.56, lng: 126.97));
    expect(await seoul.locateMe(), isNull);
    expect(seoul.usingMyPosition, isFalse);
    expect(seoul.locateNote, contains('제주도 밖'));
    expect(seoul.baseText, contains('제주시청 기준'));

    final denied = CoursesController(api: FakeApi(courses: courses), locate: () async => throw const LocateException('위치 권한이 꺼져 있어요.'));
    expect(await denied.locateMe(), isNull);
    expect(denied.locateNote, '위치 권한이 꺼져 있어요.');
    expect(denied.baseText, '내 위치를 쓸 수 없어 거리는 제주시청 기준이에요.');

    final none = CoursesController(api: FakeApi(courses: courses)); // 위치 기능 없음(테스트·기기)
    expect(await none.locateMe(), isNull);
    expect(none.baseText, startsWith('거리는 제주시청 기준이에요.'));
  });

  test('찾는 중에 또 부르면 새로 찾지 않고 같은 답을 기다림', () async {
    var asked = 0;
    final c = CoursesController(api: FakeApi(courses: courses), locate: () async {
      asked++;
      await Future<void>.delayed(const Duration(milliseconds: 10));
      return (lat: 33.46, lng: 126.52);
    });
    final both = await Future.wait([c.locateMe(), c.locateMe()]);
    expect(asked, 1);
    expect(both, [(lat: 33.46, lng: 126.52), (lat: 33.46, lng: 126.52)]);
  });

  void wideView(WidgetTester tester) {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
  }

  testWidgets('화면: 정렬 메뉴는 목록 제목 줄에, 처음엔 제주시청, ◎ 누르면 내 위치 기준', (tester) async {
    wideView(tester);
    var asked = 0;
    final api = FakeApi(courses: courses);
    await tester.pumpWidget(JejuApp(api: api, history: MemorySearchHistoryStore(), locateFn: () async {
      asked++;
      return (lat: 33.46, lng: 126.52);
    }));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    // 정렬 메뉴("가까운 순")가 "러닝코스 목록" 과 같은 줄(Row)에 있음
    final headerRow = find.ancestor(of: find.text('러닝코스 목록'), matching: find.byType(Row)).first;
    expect(find.descendant(of: headerRow, matching: find.byType(DropdownButton<String>)), findsOneWidget);
    expect(find.byType(DropdownButton<String>), findsOneWidget); // 난이도 줄에는 이제 없음
    expect(asked, 0); // 켜기 전에는 위치를 묻지 않음
    expect(find.textContaining('거리는 제주시청 기준이에요.'), findsOneWidget);
    expect(find.textContaining('출발점까지 제주시청에서'), findsWidgets);

    // 지도 오른쪽 위 "내 위치로" 버튼 → 내 위치 기준으로 다시 받음
    await tester.tap(find.byTooltip('내 위치로'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(asked, 1);
    expect(find.text('거리는 내 위치 기준이에요.'), findsOneWidget);
    expect(find.textContaining('출발점까지 내 위치에서'), findsWidgets);
  });

  testWidgets('화면: 위치 버튼을 눌러도 못 찾으면 까닭을 알림으로', (tester) async {
    wideView(tester);
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: courses),
      history: MemorySearchHistoryStore(),
      locateFn: () async => throw const LocateException('휴대폰 위치가 꺼져 있어요.'),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.textContaining('거리는 제주시청 기준이에요.'), findsOneWidget);
    await tester.tap(find.byTooltip('내 위치로'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('휴대폰 위치가 꺼져 있어요.'), findsOneWidget);
    expect(find.text('내 위치를 쓸 수 없어 거리는 제주시청 기준이에요.'), findsOneWidget);
  });

  test('내 위치를 켜면 처음 화면과 같은 모양(가까운 순 10개)으로: 검색·고른 코스·더 보기를 처음으로, 지도도 다시 맞춤', () async {
    final api = FakeApi(courses: courses, total: 30);
    final c = CoursesController(api: api, locate: () async => (lat: 33.46, lng: 126.52));
    await c.start();
    await c.setSort('long');
    await c.setBand('5-10');
    await c.search('새별');
    await c.pick(courses.first);
    final fit = c.mapFitVersion;
    await c.locateMe();
    expect(c.picked, isNull);
    expect(c.q, '');
    expect(c.sort, 'near');
    expect(c.size, listSize);
    expect(c.band, '5-10'); // 거리·난이도 칩은 그대로
    expect(api.calls.last, containsPair('sort', 'near'));
    expect(api.calls.last, containsPair('q', ''));
    expect(api.calls.last, containsPair('lat', 33.46));
    expect(c.mapFitVersion, fit + 1);
  });

  test('nearestIfFar: 5km 안에 코스가 있으면 null, 모두 멀면 목록 전체에서 가장 가까운 코스', () {
    int? away(CourseSummary c) => c.awayM;
    expect(nearLimitM, 5000);
    expect(nearestIfFar([course(id: 1, away: 2500), course(id: 2, away: 7000)], away), isNull);
    expect(nearestIfFar([course(id: 1, away: 5000)], away), isNull); // 딱 5km 는 근처
    expect(nearestIfFar([course(id: 9, away: 30000), course(id: 1, away: 12000)], away)?.id, 1); // ♥ 코스가 맨 위여도
    expect(nearestIfFar([course(id: 1)], away), isNull); // 거리를 모름
    expect(nearestIfFar(<CourseSummary>[], away), isNull);
  });

  test('nearestFar: 내 위치 기준이고 근처에 코스가 없을 때만', () async {
    final far = [course(id: 1, name: '송악산 둘레 코스', away: 9800), course(id: 2, away: 10500)];
    final c = CoursesController(api: FakeApi(courses: far), locate: () async => (lat: 33.118, lng: 126.267));
    await c.start();
    expect(c.nearestFar, isNull); // 제주시청 기준일 때는 안내하지 않음
    await c.locateMe();
    expect(c.nearestFar?.name, '송악산 둘레 코스');
    await c.pick(far.last);
    expect(c.nearestFar, isNull); // 지도에서 코스를 고른 동안은 "가까운 10개" 목록이라 안내하지 않음

    final near = CoursesController(api: FakeApi(courses: courses), locate: () async => (lat: 33.46, lng: 126.52));
    await near.start();
    await near.locateMe();
    expect(near.nearestFar, isNull);
  });

  testWidgets('화면: 내 위치 근처에 코스가 없으면 안내 + 가장 가까운 코스 출발점 길 안내', (tester) async {
    wideView(tester);
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1, name: '송악산 둘레 코스', away: 9800)]),
      history: MemorySearchHistoryStore(),
      locateFn: () async => (lat: 33.118, lng: 126.267),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('내 위치 5km 안에 코스가 없어요'), findsNothing);
    await tester.tap(find.byTooltip('내 위치로'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('내 위치 5km 안에 코스가 없어요'), findsOneWidget);
    expect(find.textContaining('송악산 둘레 코스 (9.8km)', findRichText: true), findsOneWidget);
    expect(find.widgetWithText(FilledButton, '출발점 길 안내'), findsOneWidget);
  });
}
