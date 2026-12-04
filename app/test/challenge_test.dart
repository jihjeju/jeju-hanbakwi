// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/challenge.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/widgets/challenges.dart';

import 'support.dart';

CourseSummary run(int id, {List<String>? via, int distance = 5000, String kind = 'loop', String difficulty = '보통'}) =>
    CourseSummary.fromJson(courseJson(id: id, via: via ?? ['오름$id'], distance: distance, kind: kind, difficulty: difficulty));

Challenge get(List<Challenge> list, String key) => list.firstWhere((c) => c.key == key);

void main() {
  group('완주 도전 배지 (웹 challenge.test.ts 와 같은 답)', () {
    test('완주가 없으면 받은 배지 0개, 지금 값은 모두 0', () {
      final list = challenges([]);
      expect(list.length, 9);
      expect(doneCount(list), 0);
      expect(list.every((c) => c.now == 0 && !c.done), isTrue);
    });

    test('오름 수: 같은 오름을 여러 코스로 지나도 한 번만', () {
      final list = challenges([run(1, via: ['새별오름', '이달봉']), run(2, via: ['새별오름']), run(3, via: ['다랑쉬오름'])]);
      expect(get(list, 'oreum5').now, 3);
      expect(get(list, 'oreum5').done, isFalse);
      expect(get(list, 'first').now, 1); // 목표를 넘지 않게 자름
    });

    test('거리 합: 9.96km 는 10km 로 올려 주지 않음, 10km 면 받음', () {
      expect(get(challenges([run(1, distance: 4980), run(2, distance: 4980)]), 'km10').now, 9.9);
      expect(get(challenges([run(1), run(2)]), 'km10').done, isTrue);
    });

    test('오름 잇기·어려움은 종류·난이도로, 같은 코스 두 번은 한 번만', () {
      final list = challenges([run(1, kind: 'link'), run(2, difficulty: '어려움'), run(2, difficulty: '어려움')]);
      expect(get(list, 'link').done, isTrue);
      expect(get(list, 'hard').done, isTrue);
      expect(get(list, 'km10').now, 10);
    });

    test('진행 글: 천 단위 쉼표, 정수면 소수점 없이', () {
      final many = [for (var i = 1; i <= 8; i++) run(i)]; // 오르막 96m × 8
      expect(progressText(get(challenges(many), 'halla')), '768 / 1,947m');
      expect(progressText(get(challenges([run(1, distance: 4980)]), 'km10')), '4.9 / 10km');
    });
  });

  testWidgets('완주 도전 화면: 처음엔 받은 개수 한 줄, 누르면 배지 9개와 진행 글', (tester) async {
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: SingleChildScrollView(child: Challenges(ran: [run(1, kind: 'link')])))));
    expect(find.text('완주 도전'), findsOneWidget);
    expect(find.text('2 / 9개 받음'), findsOneWidget); // 첫 완주 · 오름 잇기
    expect(find.text('어려움 정복'), findsNothing); // 처음엔 한 줄로 접혀 있음
    await tester.tap(find.text('완주 도전'));
    await tester.pump();
    expect(find.text('어려움 정복'), findsOneWidget);
    expect(find.text('5 / 10km'), findsOneWidget);
    expect(tester.takeException(), isNull); // 칸이 넘치지 않음
  });
}
