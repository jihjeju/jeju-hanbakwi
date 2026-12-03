// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/format.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/screens/course_detail_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/widgets/course_card.dart';

import 'support.dart';

/// 출입 상태 — 웹 course.test.ts "출입 상태" 와 같은 결과
void main() {
  test('목록은 출입 금지만 빼고, 배지 색 · 카드에는 알릴 것만 · 출처 링크', () {
    expect(listAccess, isNot(contains('출입 금지')));
    expect(listAccess, hasLength(4));
    expect(accessTone('출입 금지'), AccessTone.closed);
    expect(accessTone('사유지 주의'), AccessTone.caution);
    expect(accessTone('일부 통제'), AccessTone.caution);
    expect(accessTone('확인됨'), AccessTone.ok);
    expect(accessTone('확인 안 됨'), AccessTone.unknown);
    expect(showAccessOnCard('확인 안 됨'), isFalse);
    expect(showAccessOnCard('사유지 주의'), isTrue);
    expect(accessHelp.keys, hasLength(5));
    expect(isLink('https://www.khan.co.kr/article/1'), isTrue);
    expect(isLink('OpenStreetMap'), isFalse);
  });

  test('모델: access 읽기, 옛 서버(칸 없음)는 확인 안 됨', () {
    final c = CourseSummary.fromJson(courseJson(access: '일부 통제', accessNotes: [
      {'text': '백약이오름 정상부', 'source': 'https://x', 'checked': '2026-12-03'},
    ]));
    expect(c.access, '일부 통제');
    expect(c.accessNotes.single.checked, '2026-12-03');
    expect(CourseSummary.fromJson(courseJson()).access, '확인 안 됨');
    expect(Course.fromJson(courseJson(withPath: true, access: '확인됨')).access, '확인됨');
  });

  Widget scope(FakeApi api, Widget home) => AppScope(
    api: api,
    history: MemorySearchHistoryStore(),
    marks: CourseMarksController(store: MemoryCourseMarksStore()),
    profile: ProfileController(store: MemoryProfileStore()),
    auth: AuthService.disabled(),
    child: MaterialApp(theme: buildTheme(), home: home),
  );

  testWidgets('카드: 사유지 주의는 배지, 확인 안 됨은 배지 없음 (좁은 화면에서도 넘치지 않음)', (tester) async {
    tester.view.physicalSize = const Size(360 * 3, 800 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final warned = CourseSummary.fromJson(courseJson(id: 1, access: '사유지 주의', name: '백약이오름 · 문석이오름 · 아부오름 잇기 코스'));
    final plain = CourseSummary.fromJson(courseJson(id: 2, access: '확인 안 됨'));
    await tester.pumpWidget(scope(
      FakeApi(),
      Scaffold(body: Column(children: [CourseCard(course: warned, index: 271, onTap: () {}), CourseCard(course: plain, onTap: () {})])),
    ));
    await tester.pump();
    expect(find.widgetWithText(AccessBadge, '사유지 주의'), findsOneWidget);
    expect(find.text('확인 안 됨'), findsNothing);
    expect(tester.takeException(), isNull); // 넘침(overflow) 없음
  });

  testWidgets('코스 상세: 출입 안내 칸에 설명 · 근거 · 출처 · 확인한 날', (tester) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(scope(FakeApi(courses: [course(id: 1)], detailAccess: '사유지 주의'), const CourseDetailScreen(courseId: 1)));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('출입 안내'), findsOneWidget);
    expect(find.widgetWithText(AccessBadge, '사유지 주의'), findsNWidgets(2)); // 머리 줄 + 출입 안내
    expect(find.text(accessHelp['사유지 주의']!), findsOneWidget);
    expect(find.text('문석이오름 — 땅 주인이 출입을 막고 있어요'), findsOneWidget);
    expect(find.text('출처'), findsOneWidget); // 주소인 근거만 링크
    expect(find.text('OpenStreetMap'), findsOneWidget);
    expect(find.text(' · 2026-12-03 확인'), findsNWidgets(2));
  });
}
