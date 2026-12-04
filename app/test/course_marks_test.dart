// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/controllers/my_courses_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/screens/course_detail_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';

import 'support.dart';

/// 즐겨찾기 · 완주한 코스 · 공유 · 내 코스 — 웹 courseMarks.test.ts 와 같은 결과
void main() {
  test('누르면 넣고 다시 누르면 뺌, 저장한 글 읽기, 공유 글', () {
    expect(toggleId([], 3), [3]);
    expect(toggleId([3], 5), [5, 3]);
    expect(toggleId([5, 3], 3), [5]);
    final read = parseMarks('{"fav":[1,2],"ran":[2]}');
    expect(read.fav, [1, 2]);
    expect(read.ran, [2]);
    expect(parseMarks(null).fav, isEmpty);
    expect(parseMarks('{oops').fav, isEmpty);
    final odd = parseMarks('{"fav":[1,1,"x",-2],"ran":"no"}');
    expect(odd.fav, [1]);
    expect(odd.ran, isEmpty);
    final s = shareText(course(id: 7, name: '새별오름 둘레 코스'), 'https://x.app/');
    expect(s.subject, '새별오름 둘레 코스 | 제주오름');
    expect(s.text, contains('새별오름 둘레 코스 · '));
    expect(s.text, endsWith('https://x.app/courses/7'));
  });

  test('내 코스 목록: 5개 넘으면 앞 5개 + 나머지 개수, 펼치면 전부 (웹 previewList 와 같음)', () {
    final seven = [1, 2, 3, 4, 5, 6, 7];
    expect(previewList(seven, false).shown, [1, 2, 3, 4, 5]);
    expect(previewList(seven, false).hidden, 2);
    expect(previewList(seven, true).shown, seven);
    expect(previewList(seven, true).hidden, 0);
    expect(previewList([1, 2, 3, 4, 5], false).hidden, 0);
  });

  test('완주했나: 완주 목록에 있는 코스만 (즐겨찾기만 한 코스는 아님)', () {
    const marks = (fav: [1, 2], ran: [2, 9]);
    expect(hasRun(marks, 9), isTrue);
    expect(hasRun(marks, 2), isTrue);
    expect(hasRun(marks, 1), isFalse);
    expect(hasRun(emptyMarks, 9), isFalse);
  });

  test('표시 컨트롤러: 불러오기 · 누르기 · 저장', () async {
    final store = MemoryCourseMarksStore((fav: [2], ran: <int>[]));
    final m = CourseMarksController(store: store);
    await m.load();
    expect(m.isFav(2), isTrue);
    m.toggleFav(2);
    m.toggleRan(5);
    expect(m.isFav(2), isFalse);
    expect(m.isRan(5), isTrue);
    expect(store.saved.fav, isEmpty);
    expect(store.saved.ran, [5]);
  });

  test('내 코스 컨트롤러: 표시한 번호의 코스만 받아 와 묶음으로, 표시를 바꾸면 따라감', () async {
    final api = FakeApi(courses: [for (var i = 1; i <= 5; i++) course(id: i, name: '코스 $i')]);
    final m = CourseMarksController(store: MemoryCourseMarksStore((fav: [3, 1], ran: [1])));
    await m.load();
    final c = MyCoursesController(api: api, marks: m);
    await c.load();
    expect(api.calls.last['ids'], containsAll([3, 1]));
    expect(c.favItems.map((x) => x.id), [3, 1]);
    expect(c.ranItems.map((x) => x.id), [1]);
    m.toggleFav(3); // 빼면 다시 부르지 않고 바로 빠짐
    expect(c.favItems.map((x) => x.id), [1]);
    c.dispose();
  });

  testWidgets('코스 상세: ♥ · ✓(그림만) 누르면 켜지고, 공유하기는 공유 글을 넘김', (tester) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    final marks = CourseMarksController(store: MemoryCourseMarksStore());
    final shared = <String>[];
    await tester.pumpWidget(
      AppScope(
        api: FakeApi(courses: [course(id: 1)]),
        history: MemorySearchHistoryStore(),
        marks: marks,
        profile: ProfileController(store: MemoryProfileStore()),
        auth: AuthService.disabled(),
        shareFn: (text, subject) async => shared.add(text),
        child: MaterialApp(theme: buildTheme(), home: const CourseDetailScreen(courseId: 1)),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    // ♥ 는 그림만 (글자 없음) — 이름은 툴팁으로. ✓ 는 글자로 완주했는지 보여 줌
    expect(find.text('즐겨찾기'), findsNothing);
    await tester.tap(find.byTooltip('즐겨찾기'));
    await tester.pump();
    expect(marks.isFav(1), isTrue);
    expect(find.byIcon(Icons.favorite), findsOneWidget);
    // ✓ 완주: 눌러도 글자는 "완주" 그대로, 바탕만 흰색 → 초록
    Color? ranBg() => tester.widget<Material>(find.ancestor(of: find.text('완주'), matching: find.byType(Material)).first).color;
    expect(ranBg(), AppColors.surface);
    await tester.tap(find.text('완주'));
    await tester.pump();
    expect(marks.isRan(1), isTrue);
    expect(find.text('완주'), findsOneWidget);
    expect(ranBg(), AppColors.primary);
    await tester.tap(find.text('공유하기'));
    await tester.pump();
    expect(shared.single, contains('/courses/1'));
  });

  testWidgets('내 코스 탭: 즐겨찾기·완주한 코스가 묶음으로 보이고, 카드에 ♥·✓ 표시', (tester) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1, name: '코스 하나'), course(id: 2, name: '코스 둘')]),
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore((fav: [2], ran: [2])),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.byIcon(Icons.check), findsWidgets); // 코스 찾기 목록의 카드에도 ✓ 표시(글자 없이)
    expect(find.text('완주'), findsNothing);

    await tester.tap(find.text('내 코스').last);
    await tester.pumpAndSettle();
    expect(find.text('즐겨찾기'), findsOneWidget);
    expect(find.text('완주한 코스'), findsOneWidget);
    expect(find.text('코스 둘'), findsWidgets);
    expect(find.text('1개'), findsNWidgets(2));
  });
}
