// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/screens/course_detail_screen.dart';
import 'package:jeju_hanbakwi/screens/my_courses_screen.dart';
import 'package:jeju_hanbakwi/widgets/course_card.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/widgets/elevation_chart.dart';

import 'support.dart';

/// 화면 — 서버 없이(FakeApi) 그려 보고 주요 글·버튼이 나오는지
void main() {
  // 테스트 글꼴은 글자마다 네모 한 칸이라 실제보다 훨씬 넓습니다. 지도 아래 출처 글(flutter_map)이
  // 넘치지 않도록 태블릿 너비(약 690)로 그립니다. (실제 폰은 Pretendard 라 좁은 화면에서도 들어감)
  // 화면 가운데를 끌면 지도가 움직여 목록이 안 내려가므로, 끌지 않아도 다 보이게 길게(약 2500) 그립니다.
  void wideView(WidgetTester tester) {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
  }

  Future<void> pumpApp(WidgetTester tester, FakeApi api) async {
    wideView(tester);
    await tester.pumpWidget(JejuApp(api: api, history: MemorySearchHistoryStore()));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
  }

  testWidgets('코스 찾기: 인사 · 거리 칩 · 목록 10개 · 더 보기', (tester) async {
    final api = FakeApi(courses: [for (var i = 1; i <= 12; i++) course(id: i, name: '코스 $i', away: 1000 + i)]);
    await pumpApp(tester, api);
    expect(find.text('오늘은 어느 오름을 달려 볼까요?'), findsOneWidget);
    expect(find.text('3~5km'), findsOneWidget);
    expect(find.textContaining('12개 중 10개'), findsOneWidget);
    expect(find.text('코스 1'), findsOneWidget);
    expect(find.textContaining('출발점까지 제주시청에서'), findsWidgets);
    await tester.tap(find.textContaining('더 보기'));
    await tester.pump(const Duration(milliseconds: 100));
    // 개수를 늘려 다시 받지 않고, 같은 개수 + 앞 응답의 cursor 로 다음 묶음을 이어 받음
    expect(api.calls.last, containsPair('size', 10));
    expect(api.calls.last, containsPair('cursor', '10'));
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.textContaining('더 보기'), findsNothing); // 12개를 다 받으면 버튼이 사라짐
  });

  testWidgets('코스 찾기: 검색칸이 오늘 추천 카드보다 위 (웹과 같은 순서)', (tester) async {
    final api = FakeApi(courses: [course()])..todayItems = [course(id: 7, name: '오늘 코스')];
    await pumpApp(tester, api);
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('오늘 달리기 좋은 코스'), findsOneWidget);
    expect(tester.getTopLeft(find.byType(TextField)).dy, lessThan(tester.getTopLeft(find.text('오늘 달리기 좋은 코스')).dy));
  });

  testWidgets('코스 찾기: 서버가 꺼져 있으면 안내와 다시 시도', (tester) async {
    await pumpApp(tester, FakeApi(fail: true));
    expect(find.textContaining('서버에 연결할 수 없어요'), findsOneWidget);
    expect(find.text('다시 시도'), findsOneWidget);
  });

  testWidgets('코스 찾기: 결과가 없으면 안내', (tester) async {
    await pumpApp(tester, FakeApi(courses: []));
    expect(find.textContaining('조건에 맞는 코스가 없어요'), findsOneWidget);
  });

  testWidgets('검색 칸: 초성으로 오름 추천, 고르면 검색', (tester) async {
    final api = FakeApi(courses: [course()]);
    await pumpApp(tester, api);
    await tester.enterText(find.byType(TextField), 'ㅅㅂ');
    await tester.pump();
    expect(find.text('새별'), findsNothing); // 한 덩어리 글(Text.rich)이라 이름 전체로 찾음
    expect(find.textContaining('오름'), findsWidgets);
    await tester.tap(find.byType(ListTile).first);
    await tester.pump(const Duration(milliseconds: 100));
    expect(api.calls.last['q'], isNotEmpty);
    expect(find.textContaining('검색 결과'), findsOneWidget);
  });

  testWidgets('🏠 첫 화면으로: 다른 탭에서 눌러도 코스 찾기로, 걸어 둔 조건은 풀고 새로 불러옴', (tester) async {
    final api = FakeApi(courses: [for (var i = 1; i <= 12; i++) course(id: i, name: '코스 $i', away: 1000 + i)]);
    await pumpApp(tester, api);
    await tester.tap(find.text('3~5km'));
    await tester.pump(const Duration(milliseconds: 100));
    expect(api.calls.last['band'], '3-5');

    await tester.tap(find.text('기준 안내').last);
    await tester.pump();
    expect(find.text('숫자는 이렇게 계산해요'), findsOneWidget);
    final before = api.calls.length;
    await tester.tap(find.byTooltip('첫 화면으로').last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('오늘은 어느 오름을 달려 볼까요?'), findsOneWidget); // 코스 찾기 탭
    expect(api.calls.length, greaterThan(before)); // 새로 불러옴
    expect(api.calls.last['band'] ?? '', ''); // 거리 칩은 처음(전체)으로
    expect(find.textContaining('12개 중 10개'), findsOneWidget);
  });

  testWidgets('아래 탭 순서: 코스 찾기 · 내 코스 · 아트런 · 코치 · 기준 안내 (웹 아래 탭 줄과 같음)', (tester) async {
    await pumpApp(tester, FakeApi(courses: [course()]));
    final labels = tester.widget<NavigationBar>(find.byType(NavigationBar)).destinations
        .map((d) => (d as NavigationDestination).label)
        .toList();
    expect(labels, ['코스 찾기', '내 코스', '아트런', '코치', '기준 안내']);
    // 두 번째 탭을 누르면 내 코스 화면
    await tester.tap(find.text('내 코스').last);
    await tester.pump();
    expect(tester.widget<NavigationBar>(find.byType(NavigationBar)).selectedIndex, 1);
    expect(find.text('즐겨찾기와 완주한 코스는 이 휴대폰에만 저장돼요.'), findsOneWidget);
  });

  testWidgets('내 코스: 즐겨찾기 목록이 맨 위, 완주 도전은 그 아래 한 줄로 접힘', (tester) async {
    await pumpApp(tester, FakeApi(courses: [course()]));
    await tester.tap(find.text('내 코스').last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(tester.getTopLeft(find.text('즐겨찾기').first).dy, lessThan(tester.getTopLeft(find.text('완주 도전')).dy));
    expect(find.text('0 / 9개 받음'), findsOneWidget);
    expect(find.text('어려움 정복'), findsNothing);
    // 빈 묶음 그림: 검색 실패(돋보기)가 아니라 묶음 뜻에 맞게
    expect(find.byIcon(Icons.favorite_border), findsOneWidget);
    expect(find.byIcon(Icons.flag_outlined), findsOneWidget);
  });

  testWidgets('내 코스: 즐겨찾기가 5개 넘으면 5개만, 더보기로 펼치고 접기', (tester) async {
    wideView(tester);
    final marks = CourseMarksController(store: MemoryCourseMarksStore((fav: [for (var i = 1; i <= 7; i++) i], ran: <int>[])));
    await marks.load();
    await tester.pumpWidget(
      AppScope(
        api: FakeApi(courses: [for (var i = 1; i <= 7; i++) course(id: i, name: '코스 $i')]),
        history: MemorySearchHistoryStore(),
        marks: marks,
        profile: ProfileController(store: MemoryProfileStore()),
        auth: AuthService.disabled(),
        child: MaterialApp(theme: buildTheme(), home: const MyCoursesScreen()),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('7개'), findsOneWidget);
    expect(find.byType(CourseCard), findsNWidgets(5));
    await tester.tap(find.text('더보기 (2개 더)'));
    await tester.pump();
    expect(find.byType(CourseCard), findsNWidgets(7));
    await tester.tap(find.text('접기'));
    await tester.pump();
    expect(find.byType(CourseCard), findsNWidgets(5));
  });

  testWidgets('기준 안내 탭', (tester) async {
    await pumpApp(tester, FakeApi(courses: [course()]));
    await tester.tap(find.text('기준 안내').last);
    await tester.pump();
    expect(find.text('숫자는 이렇게 계산해요'), findsOneWidget);
  });

  testWidgets('코스 상세: 숫자 6칸 · 높이 그래프 · 누르면 지점 글', (tester) async {
    wideView(tester);
    await tester.pumpWidget(
      AppScope(
        api: FakeApi(courses: [course(id: 1), course(id: 2, name: '다른 코스')]),
        history: MemorySearchHistoryStore(),
        marks: CourseMarksController(store: MemoryCourseMarksStore()),
        profile: ProfileController(store: MemoryProfileStore()),
        auth: AuthService.disabled(),
        child: MaterialApp(theme: buildTheme(), home: const CourseDetailScreen(courseId: 1)),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('예상 시간'), findsOneWidget);
    expect(find.text('4.8km'), findsWidgets);
    expect(find.text('완만 (5% 미만)'), findsOneWidget);
    await tester.tapAt(tester.getCenter(find.byType(ElevationChart)));
    await tester.pump();
    expect(find.textContaining('해발'), findsWidgets);
    expect(find.textContaining('오르막'), findsWidgets);
  });

  testWidgets('코스 상세: 없는 코스 안내', (tester) async {
    wideView(tester);
    await tester.pumpWidget(
      AppScope(api: FakeApi(), history: MemorySearchHistoryStore(), marks: CourseMarksController(store: MemoryCourseMarksStore()),
        profile: ProfileController(store: MemoryProfileStore()), auth: AuthService.disabled(), child: MaterialApp(theme: buildTheme(), home: const CourseDetailScreen(courseId: 404))),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.textContaining('찾는 코스가 없어요'), findsOneWidget);
  });

  test('목록 자료로 상세를 만들 수 있음(타입 확인)', () {
    expect(Course.fromJson(courseJson(withPath: true)), isA<CourseSummary>());
  });
}
