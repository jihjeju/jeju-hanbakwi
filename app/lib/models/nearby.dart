// 출발점 근처 편의시설 (docs/api.md 의 GET /nearby): 1km 안 주차장 · 화장실 · 버스 정류장, 가까운 순.

class NearbyPlace {
  const NearbyPlace({required this.kind, required this.name, required this.lat, required this.lng, required this.distanceM});
  final String kind; // parking · toilet · bus_stop
  final String name;
  final double lat;
  final double lng;
  final int distanceM; // 출발점에서 곧은 거리

  factory NearbyPlace.fromJson(Map<String, dynamic> j) => NearbyPlace(
    kind: j['kind'] as String,
    name: j['name'] as String,
    lat: (j['lat'] as num).toDouble(),
    lng: (j['lng'] as num).toDouble(),
    distanceM: (j['distance_m'] as num).toInt(),
  );
}

class Nearby {
  const Nearby({required this.items, required this.radiusM, required this.source});
  final List<NearbyPlace> items;
  final int radiusM;
  final String source; // 출처 (꼭 보여 줌)

  factory Nearby.fromJson(Map<String, dynamic> j) => Nearby(
    items: [for (final p in j['items'] as List) NearbyPlace.fromJson(p as Map<String, dynamic>)],
    radiusM: (j['radius_m'] as num).toInt(),
    source: j['source'] as String,
  );
}
