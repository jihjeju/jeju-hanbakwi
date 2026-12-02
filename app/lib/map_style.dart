// 지도 모양: "그림 지도"(파스텔 바탕 + 오름 모양 번호) ↔ "기본 지도"(OpenStreetMap 그대로 + 동그라미 번호).
// 웹(web/src/lib/mapStyle.ts)과 같은 규칙. 앱을 켜 둔 동안만 기억합니다(저장용 패키지를 더하지 않으려고).
// 목록 지도와 상세 지도가 같은 값을 보므로, 한 곳에서 바꾸면 다른 지도도 따라 바뀝니다.
import 'package:flutter/foundation.dart';

enum MapStyle { illust, basic }

/// 지금 고른 지도 모양 (처음은 그림 지도)
final ValueNotifier<MapStyle> mapStyle = ValueNotifier(MapStyle.illust);

/// 전환 버튼에 쓸 글: 지금 모양의 반대쪽으로 가는 이름
String mapToggleLabel(MapStyle style) => style == MapStyle.illust ? '기본 지도로' : '그림 지도로';

/// 그림 지도 ↔ 기본 지도
void toggleMapStyle() {
  mapStyle.value = mapStyle.value == MapStyle.illust ? MapStyle.basic : MapStyle.illust;
}
