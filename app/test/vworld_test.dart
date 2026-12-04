// 내비 보기 바탕 지도: 브이월드 항공사진(키 있음) · 그림 지도(키 없음 · 사진 못 받음)
// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/vworld.dart';
import 'package:jeju_hanbakwi/widgets/nav_run_map.dart';

void main() {
  group('브이월드 주소 · 고르기', () {
    test('타일 주소는 {z}/{y}/{x} 순서, 항공사진 jpeg · 글자 png, 키 앞뒤 빈칸은 뗌', () {
      expect(vworldTileUrl(' k1 ', VworldLayer.satellite), 'https://api.vworld.kr/req/wmts/1.0.0/k1/Satellite/{z}/{y}/{x}.jpeg');
      expect(vworldTileUrl('k1', VworldLayer.hybrid), 'https://api.vworld.kr/req/wmts/1.0.0/k1/Hybrid/{z}/{y}/{x}.png');
    });

    test('키가 없으면 그림 지도, 있으면 항공사진, 한 장도 못 받고 6번 실패하면 그림 지도로', () {
      expect(useAerial(''), isFalse);
      expect(useAerial('   '), isFalse);
      expect(useAerial('k1'), isTrue);
      expect(useAerial('k1', failures: 5), isTrue);
      expect(useAerial('k1', failures: aerialGiveUpAfter), isFalse);
      expect(useAerial('k1', failures: 20, loadedOnce: true), isTrue); // 받은 적 있으면 가끔 끊겨도 그대로
    });
  });

  group('내비 지도 바탕', () {
    Future<List<String>> tiles(WidgetTester tester, String key) async {
      await tester.pumpWidget(MaterialApp(
        theme: buildTheme(),
        home: Scaffold(
          body: NavRunMap(path: const [[126.35, 33.36], [126.35, 33.37]], segments: const [], me: const [126.35, 33.36], aerialKey: key),
        ),
      ));
      await tester.pump();
      return [for (final t in tester.widgetList<TileLayer>(find.byType(TileLayer))) t.urlTemplate ?? ''];
    }

    testWidgets('키가 있으면 항공사진 + 길·지명 글자, 출처는 브이월드', (tester) async {
      final urls = await tiles(tester, 'test-key');
      expect(urls, hasLength(2));
      expect(urls[0], contains('/Satellite/'));
      expect(urls[1], contains('/Hybrid/'));
      expect(find.text(vworldAttribution), findsOneWidget);
    });

    testWidgets('키가 없으면 지금 그림 지도(OSM), 출처는 OpenStreetMap', (tester) async {
      final urls = await tiles(tester, '');
      expect(urls, hasLength(1));
      expect(urls.single, contains('openstreetmap'));
      expect(find.text('© OpenStreetMap 기여자'), findsOneWidget);
    });
  });
}
