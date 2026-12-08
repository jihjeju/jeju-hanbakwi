import 'dart:math' as math;

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/brand.dart';
import 'package:jeju_hanbakwi/controllers/theme_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/gpx.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/screens/profile_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/theme_mode.dart';
import 'package:jeju_hanbakwi/widgets/jeju_avatar.dart';
import 'package:jeju_hanbakwi/widgets/profile_form.dart';
import 'package:jeju_hanbakwi/widgets/profile_menu.dart';
import 'package:jeju_hanbakwi/widgets/profile_widgets.dart';
import 'package:jeju_hanbakwi/widgets/theme_switch.dart';

import 'support.dart';

/// 내 정보(개인 맞춤) · 처음 인사 · 프로필 버튼 · GPX — 웹 profile.test.ts · gpx.test.ts 와 같은 결과
void main() {
  test('계산: 기본값은 서버와 같고, 페이스·몸무게에 따라 바뀜', () {
    expect(personalMinutes(4820, 96, defaultProfile), 36);
    expect(personalKcal(4820, defaultProfile), 325);
    const fast = Profile(paceSec: 300);
    expect(personalMinutes(10000, 0, fast), 50);
    expect(personalMinutes(10000, 200, fast), 58);
    expect(personalKcal(10000, const Profile(weightKg: 80)), 829);
  });

  test('저장한 글 읽기 · 페이스 글 · 맞춤 추천', () {
    expect(identical(parseProfile(null), defaultProfile), isTrue);
    final p = parseProfile('{"gender":"female","age":31,"weightKg":55,"paceSec":360,"level":"beginner","band":"3-5"}');
    expect((p.gender, p.age, p.weightKg, p.paceSec, p.level, p.band), (Gender.female, 31, 55.0, 360, Level.beginner, '3-5'));
    final bad = parseProfile('{"gender":"x","age":200,"weightKg":5,"paceSec":10,"level":"pro","band":"99"}');
    expect((bad.gender, bad.age, bad.weightKg, bad.paceSec, bad.level, bad.band), (Gender.none, null, 65.0, 390, Level.intermediate, ''));
    expect(parsePace('6:30'), 390);
    expect(parsePace("6'30\""), 390);
    expect(parsePace('6분 30초'), 390);
    expect(parsePace('5'), 300);
    expect(parsePace('6:75'), isNull);
    expect(parsePace('1:00'), isNull);
    expect(formatPace(390), "6'30\"");
    expect(recommendedFilters(const Profile(level: Level.beginner, band: '0-3')), (band: '0-3', difficulty: '쉬움'));
    expect(recommendedFilters(const Profile(level: Level.advanced)), (band: '', difficulty: '어려움'));
  });

  test('프로필 그림: 제주 그림 10개 중 하나만, 모르는 이름은 고르기 전(null)', () {
    expect(avatarChoices.length, 11); // + "기본"(사람 모양) = 고르기 12칸
    expect(avatarChoices.map((a) => a.$1).toSet().length, 11);
    expect(avatarLabel('blackpig'), '흑돼지');
    expect(profileSummary(defaultProfile), "65kg · 6'30\"/km · 중급");
    expect(siteShareText('https://example.com/').text, '제주오름 · 오름 둘레를 달리는 제주 러닝 코스\nhttps://example.com/');
    expect(parseProfile('{"avatar":"dolharubang"}').avatar, 'dolharubang');
    expect(parseProfile('{"avatar":"pikachu"}').avatar, isNull);
    expect(parseProfile('{"avatar":3}').avatar, isNull);
    expect(parseProfile('{"weightKg":70}').avatar, isNull); // 그림이 생기기 전에 저장한 정보도 그대로 읽힘
    expect(avatarLabel('haenyeo'), '해녀');
  });

  test('GPX: 점마다 위도·경도·높이, 이름은 XML 글로, 파일 이름', () {
    final gpx = courseGpx(
      name: '새별오름 둘레 코스 <A&B>',
      path: [
        [126.36, 33.36],
        [126.37, 33.36],
        [126.36, 33.36],
      ],
      profile: [
        [0, 100],
        [1000, 150],
        [2000, 100],
      ],
      url: 'https://x.app/courses/7',
    );
    expect(gpx, startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    expect(RegExp('<trkpt ').allMatches(gpx).length, 3);
    expect(gpx, contains('<trkpt lat="33.360000" lon="126.360000"><ele>100.0</ele></trkpt>'));
    expect(gpx, contains('<name>새별오름 둘레 코스 &lt;A&amp;B&gt;</name>'));
    expect(gpxFileName('새별오름 둘레 코스 a/b:c*?"'), '새별오름_둘레_코스_abc.gpx');
    expect(gpxFileName('///'), 'course.gpx');
  });

  void bigView(WidgetTester tester) {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
  }

  testWidgets('처음 켜면 인사 화면: 비회원으로 시작 → 내 정보 저장 → 코스 찾기, 카드 시간이 내 페이스로', (tester) async {
    bigView(tester);
    final store = MemoryProfileStore(welcomed: false);
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1)]),
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore(),
      profileStore: store,
      askWelcome: true,
    ));
    await tester.pumpAndSettle();
    expect(find.text('Google 로 계속하기 (준비 중)'), findsOneWidget);
    await tester.tap(find.text('비회원으로 시작'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextField, '평소 페이스'), '5:00');
    await tester.pump();
    await tester.tap(find.text('저장하고 시작'));
    await tester.pumpAndSettle();
    expect(store.welcomed, isTrue);
    expect(store.profile.paceSec, 300);
    expect(find.text('오늘은 어느 오름을 달려 볼까요?'), findsOneWidget); // 코스 찾기 화면
    expect(find.textContaining('내 맞춤 추천'), findsOneWidget);
  });

  testWidgets('구글 설정이 있는 빌드: 인사 화면에 "Google 로 계속하기"가 눌리고, 창을 못 열면 안내', (tester) async {
    bigView(tester);
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1)]),
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore(),
      profileStore: MemoryProfileStore(welcomed: false),
      auth: AuthService(googleEnabled: true), // Supabase 준비 없이 → 로그인 창 열기는 실패
      askWelcome: true,
    ));
    await tester.pumpAndSettle();
    expect(find.text(LoginText.welcomeGoogleSoon), findsNothing);
    await tester.tap(find.text(LoginText.welcomeGoogle));
    await tester.pumpAndSettle();
    expect(find.text(LoginText.openFailed), findsOneWidget);
    expect(find.text('비회원으로 시작'), findsOneWidget); // 그대로 첫 단계
  });

  testWidgets('로그인되면(구글에서 돌아온 것과 같음) 인사 화면이 바로 내 정보 입력으로, 누구로 로그인했는지 보임', (tester) async {
    bigView(tester);
    final auth = AuthService(devToken: 'local-dev-token');
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1)]),
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore(),
      profileStore: MemoryProfileStore(welcomed: false),
      auth: auth,
      askWelcome: true,
    ));
    await tester.pumpAndSettle();
    expect(find.text('비회원으로 시작'), findsOneWidget);
    auth.signInDev();
    await tester.pumpAndSettle();
    expect(find.text('나에게 맞춰 계산할게요'), findsOneWidget);
    expect(find.text('로그인: 로컬 테스트 사용자'), findsOneWidget);
    expect(find.text('저장하고 시작'), findsOneWidget);
  });

  testWidgets('이미 인사를 봤으면 바로 코스 찾기, 오른쪽 위 프로필 → 말풍선 메뉴 → 프로필 수정(그림 12칸)', (tester) async {
    bigView(tester);
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1)]),
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore(),
      profileStore: MemoryProfileStore(welcomed: true),
      askWelcome: true,
    ));
    await tester.pumpAndSettle();
    expect(find.text('비회원으로 시작'), findsNothing);
    await tester.tap(find.byType(ProfileButton).first);
    await tester.pumpAndSettle();
    // 메뉴 순서: 내 코스 · 내 맞춤 추천이 위, 그 아래 다크 모드, 맨 아래 기준 안내
    final menu = find.byType(ProfileMenu);
    double y(String t) => tester.getTopLeft(find.descendant(of: menu, matching: find.text(t))).dy;
    expect(y(ProfileMenuText.mine), lessThan(y(ProfileMenuText.recommend)));
    expect(y(ProfileMenuText.recommend), lessThan(y(ProfileMenuText.edit)));
    expect(y(ProfileMenuText.share), lessThan(y(ProfileMenuText.dark)));
    expect(y(ProfileMenuText.dark), lessThan(y(ProfileMenuText.about))); // 기준 안내가 맨 아래
    expect(find.text(ProfileMenuText.recommendHint), findsOneWidget); // 저장 전엔 프로필부터
    await tester.tap(find.text(ProfileMenuText.edit));
    await tester.pumpAndSettle();
    expect(find.byType(ProfileMenu), findsNothing);
    await tester.enterText(find.widgetWithText(TextField, '몸무게'), '80');
    await tester.pump();
    // 프로필 그림 고르기: 기본 + 제주 그림 11개 = 12칸 중 돌하르방
    expect(find.byType(JejuAvatar), findsNWidgets(12 + 1)); // 고르는 칸 12개 + 화면 왼쪽 큰 그림 (프로필 버튼은 뒤 화면에 가려짐)
    expect(find.textContaining('· 기본'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('돌하르방'));
    await tester.pump();
    expect(find.textContaining('· 돌하르방'), findsOneWidget);
    await tester.tap(find.text('저장'));
    await tester.pumpAndSettle();
    expect(find.text('80kg'), findsOneWidget);
    expect(find.textContaining('돌하르방'), findsOneWidget); // 비회원 옆 그림 이름
    final avatars = tester.widgetList<JejuAvatar>(find.byType(JejuAvatar, skipOffstage: false)).map((a) => a.avatar);
    expect(avatars.length, greaterThanOrEqualTo(2));
    expect(avatars, everyElement('dolharubang')); // 뒤 화면의 프로필 버튼과 화면 왼쪽 그림 모두
  });

  testWidgets('프로필 그림 12칸은 휴대폰 폭에서 6개씩 2줄', (tester) async {
    tester.view.physicalSize = const Size(360 * 3, 800 * 3); // 좁은 휴대폰
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: SingleChildScrollView(padding: const EdgeInsets.all(16), child: ProfileForm(initial: defaultProfile, onSave: (_) {})))));
    final rows = tester.widgetList(find.byType(JejuAvatar)).map((w) => tester.getTopLeft(find.byWidget(w)).dy.round()).toSet();
    expect(find.byType(JejuAvatar), findsNWidgets(12));
    expect(rows.length, 2);
    // 러닝 수준 3개 · 좋아하는 거리 5개도 각각 한 줄
    // 칸 안에서 글이 작아질 수 있어(FittedBox) 몇 px 차이는 같은 줄로 봄
    double y(String t) => tester.getCenter(find.text(t)).dy;
    double spread(List<String> ts) => ts.map(y).reduce(math.max) - ts.map(y).reduce(math.min);
    expect(spread(['입문', '중급', '상급']), lessThan(10));
    expect(spread([for (final (_, t) in bandChoices) t]), lessThan(10));
    expect(tester.takeException(), isNull); // 넘침 없음
  });

  testWidgets('말풍선 메뉴: 내 코스 · 기준 안내는 그 탭으로, 내 맞춤 추천은 맞춤 조건으로 코스 찾기, 알려 주기는 공유창', (tester) async {
    bigView(tester);
    // 마지막에 기준 안내 탭으로 가면 게임 배너가 계속 움직여 pumpAndSettle 이 끝나지 않으므로 "움직임 줄이기"를 켬
    tester.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    final api = FakeApi(courses: [course(id: 1)]);
    final shared = <String>[];
    await tester.pumpWidget(JejuApp(
      api: api,
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore(),
      profileStore: MemoryProfileStore(profile: const Profile(level: Level.beginner, band: '3-5'), saved: true),
      shareFn: (text, subject) async => shared.add(text),
      theme: ThemeController(store: MemoryThemeStore()),
    ));
    await tester.pumpAndSettle();
    int tab() => tester.widget<NavigationBar>(find.byType(NavigationBar)).selectedIndex;
    Future<void> pick(String label) async {
      await tester.tap(find.byType(ProfileButton).first);
      await tester.pumpAndSettle();
      await tester.tap(find.descendant(of: find.byType(ProfileMenu), matching: find.text(label)));
      await tester.pumpAndSettle();
    }

    await pick(ProfileMenuText.mine);
    expect(tab(), 1); // 아래 탭 2번째 "내 코스"
    api.calls.clear();
    await pick(ProfileMenuText.recommend);
    expect(tab(), 0);
    expect(api.calls.first, containsPair('band', '3-5'));
    expect(api.calls.first, containsPair('difficulty', '쉬움'));
    await pick(ProfileMenuText.share);
    expect(shared.single, contains('제주오름'));
    // 바깥을 누르면 그냥 닫힘
    await tester.tap(find.byType(ProfileButton).first);
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(20, 600));
    await tester.pumpAndSettle();
    expect(find.byType(ProfileMenu), findsNothing);
    // 메뉴 안 해·달 스위치: 어둡게 바뀌어도 메뉴는 그대로 열려 있음
    await tester.tap(find.byType(ProfileButton).first);
    await tester.pumpAndSettle();
    await tester.tap(find.descendant(of: find.byType(ProfileMenu), matching: find.byType(ThemeSwitch)));
    await tester.pumpAndSettle();
    expect(AppColors.isDark, isTrue);
    expect(find.byType(ProfileMenu), findsOneWidget);
    expect(find.byType(ProfileScreen), findsNothing);
    await tester.tapAt(const Offset(20, 600));
    await tester.pumpAndSettle();
    await pick(ProfileMenuText.about); // 기준 안내 탭은 위쪽에 프로필 버튼이 없어 맨 끝에
    expect(tab(), 4);
  });

  testWidgets('코스 상세: GPX 내보내기는 .gpx 파일을 공유창으로 넘김, 시간·칼로리는 내 정보로', (tester) async {
    bigView(tester);
    final files = <(String, String)>[];
    await tester.pumpWidget(JejuApp(
      api: FakeApi(courses: [course(id: 1, name: '가삿기오름 둘레 코스')]),
      history: MemorySearchHistoryStore(),
      marksStore: MemoryCourseMarksStore(),
      profileStore: MemoryProfileStore(profile: const Profile(weightKg: 80), saved: true),
      shareFileFn: (name, content) async => files.add((name, content)),
    ));
    await tester.pumpAndSettle();
    await tester.tap(find.text('가삿기오름 둘레 코스').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('GPX 내보내기'));
    await tester.pump();
    expect(files.single.$1, '새별오름_둘레_코스.gpx'); // 가짜 서버의 상세 코스 이름
    expect(files.single.$2, contains('<trkseg>'));
  });
}
