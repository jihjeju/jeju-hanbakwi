// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/map_style.dart';
import 'package:jeju_hanbakwi/widgets/course_map.dart';

import 'support.dart';

/// 지도 모양(그림 지도 ↔ 기본 지도)
void main() {
  // 지도 모양은 앱 전체가 함께 쓰는 값이라, 테스트마다 처음(그림 지도)으로 돌려 둡니다.
  setUp(() => mapStyle.value = MapStyle.illust);

  test('버튼 글과 바꾸기', () {
    expect(mapToggleLabel(MapStyle.illust), '기본 지도로');
    expect(mapToggleLabel(MapStyle.basic), '그림 지도로');
    toggleMapStyle();
    expect(mapStyle.value, MapStyle.basic);
    toggleMapStyle();
    expect(mapStyle.value, MapStyle.illust);
  });

  testWidgets('코스 찾기 지도: 처음은 오름 모양 번호, 버튼을 누르면 기본 지도(동그라미)로, 다시 누르면 돌아옴', (tester) async {
    // 지도 아래 출처 글이 넘치지 않게 넓게 (screens_test.dart 의 wideView 와 같은 이유)
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      JejuApp(
        api: FakeApi(
          courses: [for (var i = 1; i <= 12; i++) course(id: i, name: '코스 $i', away: 1000 + i)],
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.byType(HillPin), findsNWidgets(10));
    await tester.tap(find.text('기본 지도로'));
    await tester.pump();
    expect(find.byType(HillPin), findsNothing);
    expect(find.text('그림 지도로'), findsOneWidget);
    expect(find.text('1'), findsWidgets); // 동그라미 번호
    await tester.tap(find.text('그림 지도로'));
    await tester.pump();
    expect(find.byType(HillPin), findsNWidgets(10));
  });
}
