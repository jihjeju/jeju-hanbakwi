// docs/api.md 의 "아트런" 모양(ArtShape · ArtZone · ArtCandidate)을 옮긴 자료 클래스입니다.
import 'course.dart' show Pt;

List<Pt> _points(Object? json) => [
  for (final p in (json as List? ?? const []))
    [for (final v in (p as List)) (v as num).toDouble()],
];

/// 제주 도형 하나 (outline: 0~1 좌표, y 는 위쪽이 큼)
class ArtShape {
  final String key;
  final String name;
  final List<String> words;
  final List<Pt> outline;

  const ArtShape({required this.key, required this.name, this.words = const [], this.outline = const []});

  factory ArtShape.fromJson(Map<String, dynamic> j) => ArtShape(
    key: j['key'] as String,
    name: j['name'] as String,
    words: [for (final w in (j['words'] as List? ?? const [])) w as String],
    outline: _points(j['outline']),
  );
}

/// 아트런 가능 구역 (길이 촘촘한 시내)
class ArtZone {
  final String key;
  final String name;
  final double lat;
  final double lng;

  const ArtZone({required this.key, required this.name, required this.lat, required this.lng});

  factory ArtZone.fromJson(Map<String, dynamic> j) => ArtZone(
    key: j['key'] as String,
    name: j['name'] as String,
    lat: (j['lat'] as num).toDouble(),
    lng: (j['lng'] as num).toDouble(),
  );
}

/// 코스 후보 하나 (완성도 높은 순 rank 1~3)
class ArtCandidate {
  final int rank;
  final int score; // 완성도 %
  final int distanceM;
  final int? bigRoadPct; // 큰 차도 위를 달리는 비율 % (내 위치 아트런에서 자료 범위 밖이면 null)
  final int minutes;
  final int kcal;
  final double startLat;
  final double startLng;
  final List<Pt> path; // 실제 달릴 길 [경도, 위도]
  final List<Pt> target; // 원래 도형을 그 자리에 놓은 선

  const ArtCandidate({
    required this.rank,
    required this.score,
    required this.distanceM,
    this.bigRoadPct,
    required this.minutes,
    required this.kcal,
    required this.startLat,
    required this.startLng,
    required this.path,
    required this.target,
  });

  factory ArtCandidate.fromJson(Map<String, dynamic> j) => ArtCandidate(
    rank: j['rank'] as int,
    score: j['score'] as int,
    distanceM: j['distance_m'] as int,
    bigRoadPct: j['big_road_pct'] as int?,
    minutes: j['minutes'] as int,
    kcal: j['kcal'] as int,
    startLat: (j['start_lat'] as num).toDouble(),
    startLng: (j['start_lng'] as num).toDouble(),
    path: _points(j['path']),
    target: _points(j['target']),
  );
}

/// `GET /artrun`, `/artrun/random` 응답
class ArtRun {
  final ArtShape shape;
  final ArtZone zone;
  final List<ArtCandidate> candidates;
  final String source;

  const ArtRun({required this.shape, required this.zone, required this.candidates, required this.source});

  factory ArtRun.fromJson(Map<String, dynamic> j) => ArtRun(
    shape: ArtShape.fromJson(j['shape'] as Map<String, dynamic>),
    zone: ArtZone.fromJson(j['zone'] as Map<String, dynamic>),
    candidates: [for (final c in (j['candidates'] as List)) ArtCandidate.fromJson(c as Map<String, dynamic>)],
    source: j['source'] as String? ?? '',
  );
}

/// `GET /artrun/shapes` 응답
class ArtShapes {
  final List<ArtShape> shapes;
  final List<ArtZone> zones;

  const ArtShapes({required this.shapes, required this.zones});

  factory ArtShapes.fromJson(Map<String, dynamic> j) => ArtShapes(
    shapes: [for (final s in (j['shapes'] as List)) ArtShape.fromJson(s as Map<String, dynamic>)],
    zones: [for (final z in (j['zones'] as List)) ArtZone.fromJson(z as Map<String, dynamic>)],
  );
}
