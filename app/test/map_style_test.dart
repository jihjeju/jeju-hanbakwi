// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/widgets/course_map.dart';

import 'support.dart';

/// 그림 지도(오름 모양 번호)와 줄일 수 있는 범위
void main() {
  testWidgets('코스 찾기 지도: 오름 모양 번호, 지도 모양 바꾸는 버튼은 없음, 출처는 ⓘ, 제주도 전체까지만 줄어듦', (tester) async {
    // 지도 아래 출처 글이 넘치지 않게 넓게 (screens_test.dart 의 wideView 와 같은 이유)
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(JejuApp(api: FakeApi(courses: [for (var i = 1; i <= 12; i++) course(id: i, name: '코스 $i', away: 1000 + i)]), history: MemorySearchHistoryStore()));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.byType(HillPin), findsNWidgets(10));
    expect(find.text('기본 지도로'), findsNothing);
    // 지도 출처는 ⓘ 버튼 뒤에 숨김 (누르기 전에는 글이 안 보임)
    expect(find.byType(RichAttributionWidget), findsOneWidget);
    expect(find.text('OpenStreetMap 기여자'), findsNothing);
    final options = tester.widget<FlutterMap>(find.byType(FlutterMap)).options;
    expect(options.minZoom, jejuMinZoom);
    expect(jejuMinZoom, greaterThanOrEqualTo(9));
  });
}
