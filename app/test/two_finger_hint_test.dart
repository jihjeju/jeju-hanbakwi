// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/brand.dart';
import 'package:jeju_hanbakwi/widgets/two_finger_hint.dart';

/// 지도 위 손짓: 한 손가락 끌기는 화면 스크롤에, 지도는 두 손가락으로
void main() {
  test('스크롤 화면 안 지도: 한 손가락 끌기·돌리기는 끄고, 두 손가락 벌리기·옮기기는 켬', () {
    final f = mapInScrollInteraction.flags;
    expect(f & InteractiveFlag.drag, 0);
    expect(f & InteractiveFlag.rotate, 0);
    expect(f & InteractiveFlag.pinchZoom, isNot(0));
    expect(f & InteractiveFlag.pinchMove, isNot(0));
  });

  double opacity(WidgetTester t) => t.widget<AnimatedOpacity>(find.byType(AnimatedOpacity)).opacity;

  Future<void> pump(WidgetTester t, {VoidCallback? onTapBelow}) => t.pumpWidget(MaterialApp(
        home: SizedBox(
          width: 300,
          height: 300,
          child: Stack(children: [
            Positioned.fill(child: GestureDetector(onTap: onTapBelow, child: const ColoredBox(color: Colors.green))),
            const TwoFingerHint(),
          ]),
        ),
      ));

  testWidgets('한 손가락으로 끌면 안내가 잠깐 뜨고 사라짐', (t) async {
    await pump(t);
    expect(find.text(MapHintText.twoFingers), findsOneWidget);
    expect(opacity(t), 0);
    final g = await t.startGesture(const Offset(150, 150));
    await g.moveBy(const Offset(0, -60));
    await t.pump();
    expect(opacity(t), 1);
    await g.up();
    await t.pump(const Duration(milliseconds: 1300));
    expect(opacity(t), 0);
  });

  testWidgets('두 손가락이면 안내를 띄우지 않음', (t) async {
    await pump(t);
    final a = await t.startGesture(const Offset(100, 150), pointer: 1);
    final b = await t.startGesture(const Offset(200, 150), pointer: 2);
    await a.moveBy(const Offset(0, -60));
    await b.moveBy(const Offset(0, -60));
    await t.pump();
    expect(opacity(t), 0);
    await a.up();
    await b.up();
  });

  testWidgets('살짝 누르기는 아래(지도 번호)로 그대로 전해짐', (t) async {
    var tapped = 0;
    await pump(t, onTapBelow: () => tapped++);
    await t.tapAt(const Offset(150, 150));
    await t.pump();
    expect(tapped, 1);
    expect(opacity(t), 0);
  });
}
