// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/nearby_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/models/nearby.dart';
import 'package:jeju_hanbakwi/nearby.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/widgets/nearby_card.dart';

import 'support.dart';

/// 출발점 근처 주차장·화장실·버스 정류장 — 웹 nearby.test.ts 와 같은 글
void main() {
  test('글: 종류 이름, 거리 · 걸어서 몇 분(최소 1분)', () {
    expect(nearbyKindLabel('parking'), '주차장');
    expect(nearbyKindLabel('toilet'), '화장실');
    expect(nearbyKindLabel('bus_stop'), '버스 정류장');
    expect(formatNearbyDistance(85), '85m · 걸어서 1분');
    expect(formatNearbyDistance(430), '430m · 걸어서 6분');
    expect(formatNearbyDistance(1000), '1.0km · 걸어서 14분');
    expect(formatNearbyDistance(10), '10m · 걸어서 1분');
  });

  test('응답 모양 읽기', () {
    final n = Nearby.fromJson(nearbyJson());
    expect(n.items.length, 3);
    expect(n.items.first.kind, 'parking');
    expect(n.items.first.distanceM, 85);
    expect(n.radiusM, 1000);
    expect(n.source, contains('OpenStreetMap'));
  });

  test('컨트롤러: 출발점 위치로 불러오고, 실패하면 오류 글 · 지도 표지는 빈 목록', () async {
    final api = FakeApi();
    final c = NearbyController(api: api, lat: 33.37, lng: 126.36);
    expect(c.places, isEmpty);
    await c.load();
    expect(api.nearbyCalls.single, (33.37, 126.36));
    expect(c.loading, isFalse);
    expect(c.places.length, 3);
    api.nearbyFail = true;
    final failed = NearbyController(api: api, lat: 33.37, lng: 126.36);
    await failed.load();
    expect(failed.error, isNotNull);
    expect(failed.places, isEmpty);
  });

  Widget scope(FakeApi api, Widget child) => AppScope(
    api: api,
    history: MemorySearchHistoryStore(),
    marks: CourseMarksController(store: MemoryCourseMarksStore()),
    profile: ProfileController(store: MemoryProfileStore()),
    auth: AuthService.disabled(),
    child: MaterialApp(theme: buildTheme(), home: Scaffold(body: SingleChildScrollView(child: child))),
  );

  testWidgets('카드: 아이콘 · 이름 · 거리 · 출처 (360 폭에서 넘치지 않음)', (tester) async {
    tester.view.physicalSize = const Size(360 * 3, 800 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final api = FakeApi();
    final c = NearbyController(api: api, lat: 33.37, lng: 126.36);
    addTearDown(c.dispose);
    await tester.pumpWidget(scope(api, NearbyCard(controller: c)));
    expect(find.text('주차장·화장실·버스 정류장을 찾는 중이에요...'), findsOneWidget); // 처음은 불러오는 중
    await c.load();
    await tester.pumpAndSettle();
    expect(find.text('새별오름 주차장'), findsOneWidget);
    expect(find.text('85m · 걸어서 1분'), findsOneWidget);
    expect(find.text('1.0km · 걸어서 14분'), findsOneWidget);
    expect(find.byIcon(Icons.wc), findsOneWidget);
    expect(find.text('© OpenStreetMap 기여자 (ODbL)'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('카드: 1km 안에 없으면 안내, 서버가 안 되면 다시 시도', (tester) async {
    final api = FakeApi()..nearbyEmpty = true;
    final empty = NearbyController(api: api, lat: 33.37, lng: 126.36);
    addTearDown(empty.dispose);
    await tester.pumpWidget(scope(api, NearbyCard(controller: empty)));
    await empty.load();
    await tester.pumpAndSettle();
    expect(find.textContaining('1km 안에 알려진'), findsOneWidget);

    api
      ..nearbyEmpty = false
      ..nearbyFail = true;
    final failed = NearbyController(api: api, lat: 33.37, lng: 126.36);
    addTearDown(failed.dispose);
    await tester.pumpWidget(scope(api, NearbyCard(controller: failed)));
    await failed.load();
    await tester.pumpAndSettle();
    expect(find.text('지금은 근처 시설을 불러오지 못했어요.'), findsOneWidget);
    api.nearbyFail = false;
    await tester.tap(find.text('다시 시도'));
    await tester.pumpAndSettle();
    expect(find.text('새별오름 주차장'), findsOneWidget);
  });

  test('nearbyKindHint: 이름만으로 모르는 곳에만 종류 글 (웹과 같은 답)', () {
    expect(nearbyKindHint('bus_stop', '제6부두'), '버스 정류장');
    expect(nearbyKindHint('bus_stop', '사라봉 정류소'), isNull);
    expect(nearbyKindHint('parking', '사라봉 공영주차장'), isNull);
    expect(nearbyKindHint('toilet', '개방화장실'), isNull);
    expect(nearbyKindHint('toilet', '별도봉 쉼터'), '화장실');
  });
}
