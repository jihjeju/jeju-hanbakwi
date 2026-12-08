// 기준 안내의 "제주를 찾아서" 배너: 자료 출처 밑에 보이고, 누르면 게임 주소로 가는지
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/brand.dart';
import 'package:jeju_hanbakwi/config.dart';
import 'package:jeju_hanbakwi/screens/about_screen.dart';
import 'package:jeju_hanbakwi/widgets/game_banner.dart';

void main() {
  test('게임 주소는 웹 주소 + /game/index.html (끝의 / 는 겹치지 않음)', () {
    expect(GameBannerText.url('https://a.vercel.app'), 'https://a.vercel.app/game/index.html');
    expect(GameBannerText.url('http://10.0.2.2:3000/ '), 'http://10.0.2.2:3000/game/index.html');
  });

  testWidgets('기준 안내 맨 아래(자료 출처 밑)에 배너가 있다', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: AboutScreen()));
    final list = find.byType(Scrollable).first;
    await tester.scrollUntilVisible(find.byType(GameBanner), 300, scrollable: list);
    expect(find.byType(GameBanner), findsOneWidget);
    expect(find.bySemanticsLabel(GameBannerText.alt), findsOneWidget);
    // 자료 출처 제목보다 아래
    expect(tester.getTopLeft(find.byType(GameBanner)).dy, greaterThan(tester.getTopLeft(find.text('자료 출처')).dy));
  });

  testWidgets('배너를 누르면 게임 주소를 연다 (앱에서는 앱 안 게임 화면)', (tester) async {
    Uri? opened;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: GameBanner(open: (_, u) async { opened = u; return true; })),
    ));
    await tester.tap(find.byKey(const Key('game-banner')));
    await tester.pump();
    expect(opened.toString(), GameBannerText.url(Config.webUrl));
    expect(find.text(GameBannerText.openFailed), findsNothing);
  });

  testWidgets('열지 못하면 앱이 죽지 않고 안내만 띄운다', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: GameBanner(open: (_, _) async => throw Exception('화면 못 엶'))),
    ));
    await tester.tap(find.byKey(const Key('game-banner')));
    await tester.pump();
    expect(find.text(GameBannerText.openFailed), findsOneWidget);
  });

  testWidgets('"플레이 하러 가기" 칩이 보이고, 움직임 줄이기를 켜면 멈춘다', (tester) async {
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: GameBanner(open: (_, _) async => true))));
    expect(find.text(GameBannerText.cta), findsOneWidget);
    expect(tester.hasRunningAnimations, isTrue); // 평소엔 움직임

    await tester.pumpWidget(MaterialApp(
      home: MediaQuery(
        data: const MediaQueryData(disableAnimations: true),
        child: Scaffold(body: GameBanner(open: (_, _) async => true)),
      ),
    ));
    await tester.pump();
    expect(tester.hasRunningAnimations, isFalse);
    expect(find.text(GameBannerText.cta), findsOneWidget);
  });
}
