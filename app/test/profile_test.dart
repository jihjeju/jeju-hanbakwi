// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/gpx.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/widgets/jeju_avatar.dart';
import 'package:jeju_hanbakwi/widgets/profile_widgets.dart';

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
    expect(avatarChoices.length, 10);
    expect(avatarChoices.map((a) => a.$1).toSet().length, 10);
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

  testWidgets('이미 인사를 봤으면 바로 코스 찾기, 오른쪽 위 프로필 → 내 정보 보기·고치기', (tester) async {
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
    expect(find.text('내 프로필'), findsWidgets);
    expect(find.text('65kg'), findsOneWidget);
    await tester.tap(find.text('프로필 고치기'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextField, '몸무게'), '80');
    await tester.pump();
    // 프로필 그림 고르기: 제주 그림 10개 중 돌하르방
    expect(find.byType(JejuAvatar), findsNWidgets(10 + 1)); // 고르는 그림 10개 + 화면 왼쪽 큰 그림 (프로필 버튼은 뒤 화면에 가려짐)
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
