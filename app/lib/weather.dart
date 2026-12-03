// 오늘 달리기 날씨를 화면 글로 바꾸는 순수 함수 (웹 lib/weather.ts 와 같은 답). 날씨 받기·판단은 서버가 합니다.

/// 달리기 판단 → 배지 글
String runLevelLabel(String level) => switch (level) {
  'good' => '달리기 좋음',
  'bad' => '오늘은 쉬어요',
  _ => '조심해서 달리기',
};

/// "2026-12-03T16:00" → "16시" (자정은 날이 바뀐 것이 보이게 "내일 0시")
String hourLabel(String time) {
  final h = int.tryParse(time.length >= 13 ? time.substring(11, 13) : '') ?? 0;
  return h == 0 ? '내일 0시' : '$h시';
}

/// 온도: 반올림 정수 + °, 모르면 "-"
String formatTemp(double? v) => v == null ? '-' : '${v.round()}°';

/// 바람: "초속 6m", 돌풍이 바람보다 3m 넘게 세면 "(돌풍 11m)" 도
String formatWind(double? wind, [double? gust]) {
  if (wind == null) return '-';
  final base = '초속 ${wind.round()}m';
  return gust != null && gust - wind > 3 ? '$base (돌풍 ${gust.round()}m)' : base;
}

/// 강수 확률: "30%", 모르면 "-"
String formatRain(int? p) => p == null ? '-' : '$p%';
