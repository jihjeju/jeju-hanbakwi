// 출발점 근처 편의시설을 화면 글로 바꾸는 순수 함수 (웹 lib/nearby.ts 와 같은 답).

/// 종류 이름
String nearbyKindLabel(String kind) => switch (kind) {
  'parking' => '주차장',
  'toilet' => '화장실',
  _ => '버스 정류장',
};

const _walkMPerMin = 70; // 천천히 걷는 빠르기(분당 70m) — 곧은 거리라 실제 길은 조금 더 멂

/// 거리 글: "85m · 걸어서 1분", 1km 는 "1.0km · 걸어서 14분"
String formatNearbyDistance(int m) {
  final dist = m >= 1000 ? '${(m / 1000).toStringAsFixed(1)}km' : '${m}m';
  final minutes = (m / _walkMPerMin).round();
  return '$dist · 걸어서 ${minutes < 1 ? 1 : minutes}분';
}
