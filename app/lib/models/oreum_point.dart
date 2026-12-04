/// 오름 도장 지도의 점 하나 — 러닝 코스가 실제로 지나는 오름 (`GET /oreums/points`, docs/api.md)
class OreumPoint {
  final int id;
  final String name;
  final double lat;
  final double lng;
  const OreumPoint({required this.id, required this.name, required this.lat, required this.lng});

  factory OreumPoint.fromJson(Map<String, dynamic> j) => OreumPoint(
    id: (j['id'] as num).toInt(),
    name: j['name'] as String,
    lat: (j['lat'] as num).toDouble(),
    lng: (j['lng'] as num).toDouble(),
  );
}
