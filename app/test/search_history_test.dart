// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/controllers/courses_controller.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/widgets/course_map.dart';

import 'support.dart';

/// 최근 검색어 — 웹 searchHistory.test.ts 와 같은 결과
void main() {
  test('새 검색어는 맨 앞, 같은 말은 한 번만, 빈 글은 무시, 최대 5개', () {
    var h = <String>[];
    h = addSearch(h, ' 새별오름 ');
    h = addSearch(h, '산방산');
    h = addSearch(h, '새별오름');
    expect(h, ['새별오름', '산방산']);
    expect(identical(addSearch(h, '   '), h), isTrue);
    for (final q in ['a', 'b', 'c', 'd', 'e']) {
      h = addSearch(h, q);
    }
    expect(h.length, historyMax);
    expect(h.first, 'e');
    expect(removeSearch(['새별오름', '산방산'], '새별오름'), ['산방산']);
  });

  test('저장한 글 읽기: 깨진 값은 빈 기록', () {
    expect(parseHistory('["새별오름","산방산"]'), ['새별오름', '산방산']);
    expect(parseHistory(null), isEmpty);
    expect(parseHistory('{oops'), isEmpty);
    expect(parseHistory('{"a":1}'), isEmpty);
    expect(parseHistory('["새별", 3, ""]'), ['새별']);
  });

  test('컨트롤러: 검색하면 기록·저장, 검색 지우기는 기록 안 함, 하나·전체 지우기', () async {
    final store = MemorySearchHistoryStore(['다랑쉬']);
    final c = CoursesController(api: FakeApi(courses: [course(id: 1)]), history: store);
    await c.start();
    expect(c.searches, ['다랑쉬']); // 저장해 둔 기록을 불러옴
    await c.search('새별');
    await c.search('');
    expect(c.searches, ['새별', '다랑쉬']);
    expect(store.saved, ['새별', '다랑쉬']);
    c.removeSearchHistory('다랑쉬');
    expect(store.saved, ['새별']);
    c.clearSearchHistory();
    expect(c.searches, isEmpty);
    expect(store.saved, isEmpty);
  });

  testWidgets('검색 칸 아래 최근 검색: 누르면 다시 검색, × 로 하나 지우기, 전체 삭제', (tester) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    final store = MemorySearchHistoryStore(['새별', '산방산']);
    await tester.pumpWidget(JejuApp(api: FakeApi(courses: [course(id: 1)]), history: store));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.text('최근 검색'), findsOneWidget);
    final mapBefore = tester.state(find.byType(CourseMap));
    await tester.tap(find.widgetWithText(InputChip, '산방산'));
    await tester.pump();
    expect(find.textContaining('검색 결과'), findsOneWidget);
    expect(store.saved.first, '산방산'); // 다시 찾은 말이 맨 앞으로

    await tester.tap(find.byTooltip('새별 검색 기록 지우기'));
    await tester.pump();
    expect(store.saved, ['산방산']);

    await tester.tap(find.text('전체 삭제'));
    await tester.pump();
    expect(find.text('최근 검색'), findsNothing);
    expect(store.saved, isEmpty);
    // 위쪽 줄이 생기고 없어져도 지도는 새로 만들어지지 않음 (새로 만들면 지도 그림이 비어 보였음)
    expect(identical(tester.state(find.byType(CourseMap)), mapBefore), isTrue);
  });
}
