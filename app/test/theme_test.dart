// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/controllers/theme_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/theme_mode.dart';
import 'package:jeju_hanbakwi/widgets/profile_widgets.dart';
import 'package:jeju_hanbakwi/widgets/theme_switch.dart';

import 'support.dart';

/// 다크 모드 — 웹 theme.test.ts 와 같은 규칙
void main() {
  void bigView(WidgetTester tester) {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
  }

  test('저장한 글: light·dark 만, 나머지는 고른 적 없음(null)', () {
    expect(parseThemeChoice('dark'), ThemeChoice.dark);
    expect(parseThemeChoice('light'), ThemeChoice.light);
    expect(parseThemeChoice(null), isNull);
    expect(parseThemeChoice('blue'), isNull);
  });

  test('고른 것이 휴대폰 설정보다 먼저, 고른 적 없으면 휴대폰 설정', () {
    expect(resolveDark(ThemeChoice.light, Brightness.dark), isFalse);
    expect(resolveDark(ThemeChoice.dark, Brightness.light), isTrue);
    expect(resolveDark(null, Brightness.dark), isTrue);
    expect(resolveDark(null, Brightness.light), isFalse);
  });

  test('컨트롤러: 스위치로 고르면 저장, 고른 뒤에는 휴대폰 설정이 바뀌어도 그대로', () async {
    final store = MemoryThemeStore();
    final c = ThemeController(store: store);
    await c.load();
    expect(c.dark, isFalse);
    c.setSystem(Brightness.dark);
    expect(c.dark, isTrue); // 고른 적 없으면 따라감
    c.setDark(false);
    expect(store.saved, ThemeChoice.light);
    c.setSystem(Brightness.dark);
    expect(c.dark, isFalse);
  });

  test('AppColors: 어두우면 바탕·글자 색이 바뀌고 초록은 밝게, 감귤은 그대로', () {
    AppColors.useDark(true);
    expect(AppColors.sand, const Color(0xFF0F1612));
    expect(AppColors.ink, const Color(0xFFE4EBE6));
    expect(AppColors.primary, const Color(0xFF2E9E5B));
    expect(buildTheme().colorScheme.brightness, Brightness.dark);
    AppColors.useDark(false);
    expect(AppColors.sand, const Color(0xFFF6F8F6));
    expect(AppColors.primary, const Color(0xFF1F7A45));
    expect(AppColors.accent, const Color(0xFFF2994A));
  });

  test('밝은 화면: 초록 글자·초록 버튼 위 흰 글자·난이도 배지 글자가 4.5:1 넘게 보임', () {
    double ratio(Color a, Color b) {
      final la = a.computeLuminance(), lb = b.computeLuminance();
      return ((la > lb ? la : lb) + 0.05) / ((la > lb ? lb : la) + 0.05);
    }

    // 배지 바탕: 같은 색 10% (웹 bg-easy/10 과 같음)
    Color tint(Color c) => Color.alphaBlend(c.withValues(alpha: 0.1), Colors.white);
    AppColors.useDark(false);
    expect(ratio(AppColors.primary, Colors.white), greaterThanOrEqualTo(4.5));
    expect(ratio(AppColors.primary, AppColors.primarySoft), greaterThanOrEqualTo(4.5));
    expect(ratio(AppColors.easy, tint(AppColors.easy)), greaterThanOrEqualTo(4.5));
    expect(ratio(AppColors.hard, tint(AppColors.hard)), greaterThanOrEqualTo(4.5));
  });

  testWidgets('프로필 메뉴의 해·달 스위치를 누르면 화면 전체가 어두워지고 저장됨, 다시 누르면 밝게', (tester) async {
    bigView(tester);
    final store = MemoryThemeStore();
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1)]),
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore(),
      profileStore: MemoryProfileStore(),
      theme: ThemeController(store: store),
    ));
    await tester.pumpAndSettle();
    Color pageColor() => tester.widget<Scaffold>(find.byType(Scaffold).last).backgroundColor ?? Theme.of(tester.element(find.byType(Scaffold).last)).scaffoldBackgroundColor;
    expect(pageColor(), const Color(0xFFF6F8F6));
    expect(find.byType(ThemeSwitch), findsNothing); // 위쪽 줄에는 없고 프로필 말풍선 메뉴 안에만

    await tester.tap(find.byType(ProfileButton).first);
    await tester.pumpAndSettle();
    await tester.tap(find.byType(ThemeSwitch).first);
    await tester.pumpAndSettle();
    expect(AppColors.isDark, isTrue);
    expect(store.saved, ThemeChoice.dark);
    expect(pageColor(), const Color(0xFF0F1612));
    expect(tester.getSemantics(find.byType(ThemeSwitch).first), matchesSemantics(label: '다크 모드', isButton: true, hasToggledState: true, isToggled: true, hasTapAction: true));

    await tester.tap(find.byType(ThemeSwitch).first);
    await tester.pumpAndSettle();
    expect(AppColors.isDark, isFalse);
    expect(store.saved, ThemeChoice.light);
  });

  testWidgets('저장해 둔 선택(어둡게)으로 처음부터 어둡게 켜짐', (tester) async {
    bigView(tester);
    final theme = ThemeController(store: MemoryThemeStore(ThemeChoice.dark));
    await theme.load();
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1)]),
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore(),
      profileStore: MemoryProfileStore(),
      theme: theme,
    ));
    await tester.pumpAndSettle();
    expect(AppColors.isDark, isTrue);
    expect(Theme.of(tester.element(find.byType(Scaffold).last)).colorScheme.brightness, Brightness.dark);
  });
}
