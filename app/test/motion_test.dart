// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/motion.dart';
import 'package:jeju_hanbakwi/screens/splash_screen.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/widgets/running_indicator.dart';

/// 첫 화면(물결처럼 계단 오르는 "제주오름")과 불러오는 중 달리는 사람
void main() {
  test('계단: 아래에서 한 글자씩 올라 계단 모양이 됐다가, 끝에는 한 줄로 정렬', () {
    for (var i = 0; i < 4; i++) {
      final start = stairStep(i, 4, 0);
      expect(start.opacity, 0);
      expect(start.dy, greaterThan(0)); // 아래쪽
      // 다 오른 직후(정렬 전): 뒤 글자일수록 한 칸씩 높음 = 오르막 계단
      expect(stairStep(i, 4, stairSettleStart).dy, closeTo(-i * stairRise, 0.001));
      // 끝: 모두 같은 줄
      final end = stairStep(i, 4, 1);
      expect(end.opacity, 1);
      expect(end.dy, closeTo(0, 0.001));
    }
    // 글자가 차례로 움직임: 중간쯤엔 첫 글자는 다 왔고 마지막 글자는 아직
    expect(stairStep(0, 4, 0.5).opacity, 1);
    expect(stairStep(3, 4, 0.5).opacity, lessThan(1));
  });

  test('부드러움(물결): 1/200 마다 움직이는 거리가 작고, 계단 오르기·정렬 모두 끊김 없음', () {
    for (var i = 0; i < 4; i++) {
      for (var k = 0; k < 200; k++) {
        final a = stairStep(i, 4, k / 200), b = stairStep(i, 4, (k + 1) / 200);
        expect((b.dy - a.dy).abs(), lessThan(3), reason: '글자 $i, ${k / 200}');
      }
    }
  });

  test('달리는 사람: 위로만 통통(아래로는 안 내려감), 한 걸음이 끝나면 제자리', () {
    for (var k = 0; k <= 20; k++) {
      final b = runnerBob(k / 20);
      expect(b.dy, lessThanOrEqualTo(0));
      expect(b.dy, greaterThanOrEqualTo(-4));
    }
    expect(runnerBob(0).dy, closeTo(0, 1e-9));
    expect(runnerBob(1).dy.abs(), lessThan(1e-9));
  });

  testWidgets('첫 화면: 로고와 "제주오름" 이 나오고, 움직임이 끝나면 다음 화면으로', (tester) async {
    await tester.pumpWidget(MaterialApp(
      theme: buildTheme(),
      home: const SplashScreen(next: Text('다음 화면'), duration: Duration(milliseconds: 300), hold: Duration(milliseconds: 100)),
    ));
    expect(find.byIcon(Icons.terrain), findsOneWidget);
    for (final ch in ['제', '주', '오', '름']) {
      expect(find.text(ch), findsOneWidget);
    }
    expect(find.text('다음 화면'), findsNothing);
    await tester.pump(const Duration(milliseconds: 300)); // 움직임 끝
    await tester.pump(const Duration(milliseconds: 100)); // 잠깐 멈춤
    await tester.pumpAndSettle(); // 넘어가기(흐려지며)
    expect(find.text('다음 화면'), findsOneWidget);
  });

  testWidgets('달리는 사람: 기다림이 짧으면 안 보이고, 길어지면 오른쪽 아래에 나타났다가 끝나면 사라짐', (tester) async {
    final pending = ValueNotifier(0);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: Center(child: RunningIndicator(pending: pending)))));
    double opacity() => tester.widget<AnimatedOpacity>(find.byType(AnimatedOpacity)).opacity;
    expect(opacity(), 0);

    pending.value = 1;
    await tester.pump(const Duration(milliseconds: 100));
    pending.value = 0; // 0.1초 만에 끝남 → 나타나지 않음
    await tester.pump(const Duration(milliseconds: 300));
    expect(opacity(), 0);

    pending.value = 1; // 오래 걸림
    await tester.pump(const Duration(milliseconds: 300));
    expect(opacity(), 1);
    expect(find.byIcon(Icons.directions_run), findsOneWidget); // 검정 달리는 사람
    pending.value = 0;
    await tester.pump();
    expect(opacity(), 0);
    await tester.pump(const Duration(milliseconds: 300));
  });
}
