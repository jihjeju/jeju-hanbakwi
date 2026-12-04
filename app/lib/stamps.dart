// 오름 도장 지도: 완주한 코스(✓)가 지나는 오름마다 도장을 찍습니다. 웹 lib/stamps.ts 와 같은 규칙·같은 답.
// 화면은 widgets/oreum_stamps.dart. 오름 점은 서버 GET /oreums/points(코스가 실제로 지나는 오름만)에서 받습니다.
import 'dart:math' as math;

import 'models/course.dart';
import 'models/oreum_point.dart';

/// 도장 하나: 오름 + 그 오름을 지나는 완주 코스들(완주 목록 순서 그대로)
class OreumStamp {
  const OreumStamp(this.oreum, this.courses);
  final OreumPoint oreum;
  final List<CourseSummary> courses;
}

class StampBoard {
  const StampBoard({required this.stamps, required this.rest, required this.total});
  final List<OreumStamp> stamps; // 도장 찍은 오름 (이름순)
  final List<OreumPoint> rest; // 아직 안 간 오름 (옅은 점)
  final int total; // 제주 오름 N개 — 서로 다른 오름 점 수
}

// 서버가 via_oreums 와 같은 함수로 점을 골라 위치가 똑같지만, 자료가 바뀌어 조금 어긋나도 맞추고
// 같은 이름의 먼 오름에 잘못 찍지는 않도록 이 거리 안에서 가장 가까운 점을 고릅니다.
const double _matchM = 1000;

/// 두 위치 사이 대략의 거리(m). 제주 정도 넓이에서는 평면으로 봐도 충분합니다.
double _roughM(double lat1, double lng1, double lat2, double lng2) {
  final dy = (lat1 - lat2) * 111000;
  final dx = (lng1 - lng2) * 111000 * math.cos(lat1 * math.pi / 180);
  return math.sqrt(dx * dx + dy * dy);
}

/// 코스가 지나는 오름 하나 → 지도 위 점 (이름이 같고 1km 안에서 가장 가까운 것, 없으면 null)
OreumPoint? _match(Map<String, List<OreumPoint>> byName, ViaOreum v) {
  OreumPoint? best;
  var bestM = _matchM;
  for (final p in byName[v.name] ?? const <OreumPoint>[]) {
    final m = _roughM(p.lat, p.lng, v.lat, v.lng);
    if (m <= bestM) {
      best = p;
      bestM = m;
    }
  }
  return best;
}

/// 오름 점들 + 완주한 코스들 → 도장판. 같은 코스가 두 번 와도, 한 오름을 여러 코스로 지나도 도장은 하나.
StampBoard stampBoard(List<OreumPoint> points, List<CourseSummary> ran) {
  final unique = {for (final p in points) p.id: p}.values.toList();
  final byName = <String, List<OreumPoint>>{};
  for (final p in unique) {
    (byName[p.name] ??= []).add(p);
  }

  final courses = {for (final c in ran) c.id: c}.values;
  final hit = <int, List<CourseSummary>>{}; // 오름 id → 지나는 완주 코스
  for (final c in courses) {
    for (final v in c.viaOreums) {
      final p = _match(byName, v);
      if (p == null) continue;
      final list = hit[p.id] ??= [];
      if (!list.contains(c)) list.add(c);
    }
  }

  final stamps = [for (final p in unique) if (hit.containsKey(p.id)) OreumStamp(p, hit[p.id]!)]
    ..sort((a, b) {
      final byText = a.oreum.name.compareTo(b.oreum.name); // 한글은 글자 번호 순 = 가나다 순
      return byText != 0 ? byText : a.oreum.id - b.oreum.id;
    });
  return StampBoard(stamps: stamps, rest: [for (final p in unique) if (!hit.containsKey(p.id)) p], total: unique.length);
}
