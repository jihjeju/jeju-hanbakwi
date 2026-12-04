// 브이월드(국토교통부 공간정보 오픈플랫폼) 항공사진 타일. 내비 보기 바탕 지도에만 씁니다(평면 보기는 그림 지도 그대로).
// 키는 env.json 의 VWORLD_KEY (Config.vworldKey). 키가 없거나 사진을 못 받으면 그림 지도(OSM)로 돌아갑니다.
// 키 받는 법: docs/deploy.md "브이월드 항공사진 키".

/// 브이월드 WMTS 층: 항공사진(Satellite, jpeg) · 그 위에 겹치는 길·지명 글자(Hybrid, 투명 png)
enum VworldLayer { satellite, hybrid }

/// 타일 주소 틀. 브이월드는 {z}/{y}/{x} 순서(행 → 열)라 OSM 의 {z}/{x}/{y} 와 다름
String vworldTileUrl(String key, VworldLayer layer) => switch (layer) {
  VworldLayer.satellite => 'https://api.vworld.kr/req/wmts/1.0.0/${key.trim()}/Satellite/{z}/{y}/{x}.jpeg',
  VworldLayer.hybrid => 'https://api.vworld.kr/req/wmts/1.0.0/${key.trim()}/Hybrid/{z}/{y}/{x}.png',
};

/// 브이월드 항공사진이 있는 가장 큰 확대 정도 (더 크게 보면 이 사진을 늘려 씀)
const int vworldMaxZoom = 19;

/// 사진을 한 장도 못 받은 채 이만큼 실패하면 키가 틀렸거나 막힌 것으로 보고 그림 지도로 돌아감
const int aerialGiveUpAfter = 6;

/// 내비 보기 바탕을 항공사진으로 할지: 키가 있고, (한 장이라도 받았거나) 아직 실패가 적으면
bool useAerial(String key, {int failures = 0, bool loadedOnce = false}) =>
    key.trim().isNotEmpty && (loadedOnce || failures < aerialGiveUpAfter);

/// 지도 아래 출처 (브이월드 이용 약관: 출처를 밝혀야 함)
const String vworldAttribution = '© 국토교통부 공간정보 오픈플랫폼(브이월드)';
const String vworldSite = 'https://www.vworld.kr';
