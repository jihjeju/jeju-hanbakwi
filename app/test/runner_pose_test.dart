// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/runner_pose.dart';
import 'package:jeju_hanbakwi/widgets/runner_loader.dart';
import 'package:jeju_hanbakwi/widgets/state_views.dart';

/// 불러오는 중에 제자리에서 뛰는 사람
void main() {
  test('한 걸음 주기(0~1)마다 같은 자세로 돌아옴', () {
    final a = runnerPose(0.1), b = runnerPose(1.1);
    expect(b.thighA, closeTo(a.thighA, 1e-9));
    expect(b.armB, closeTo(a.armB, 1e-9));
  });

  test('팔다리는 서로 반대로: 앞다리가 앞으로 가면 같은 쪽 팔은 뒤로, 다른 다리는 뒤로', () {
    final p = runnerPose(0.25); // 앞다리가 가장 앞
    expect(p.thighA, lessThan(0)); // − = 앞(오른쪽)
    expect(p.thighB, greaterThan(0));
    expect(p.armA, greaterThan(0));
    expect(p.armB, lessThan(0));
  });

  test('뒤로 간 다리는 무릎을 많이 접고(60°), 앞으로 간 다리는 거의 폄(10°)', () {
    final p = runnerPose(0.25);
    expect(p.shinA, closeTo(10, 1e-9));
    expect(p.shinB, closeTo(60, 1e-9));
  });

  test('다리가 가장 벌어졌을 때 몸이 위로 뜨고, 다리가 모일 때 내려옴', () {
    expect(runnerPose(0.25).bob, closeTo(-2, 1e-9));
    expect(runnerPose(0).bob, closeTo(0, 1e-9));
  });

  test('발은 땅(그림판 안)보다 아래로 내려가지 않음', () {
    for (var i = 0; i < 20; i++) {
      final p = runnerPose(i / 20);
      for (final (thigh, shin) in [(p.thighA, p.shinA), (p.thighB, p.shinB)]) {
        final knee = limbEnd(runnerHip, thigh, thighLen);
        expect(limbEnd(knee, thigh + shin, shinLen).y, lessThanOrEqualTo(runnerGroundY - 3));
      }
    }
  });

  testWidgets('불러오는 중 화면에 뛰는 사람과 글', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Scaffold(body: LoadingView(message: '불러오는 중이에요'))));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byType(RunnerLoader), findsOneWidget);
    expect(find.text('불러오는 중이에요'), findsOneWidget);
    expect(find.bySemanticsLabel('불러오는 중'), findsOneWidget);
  });
}
