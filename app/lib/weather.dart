// 오늘 달리기 날씨를 화면 글로 바꾸는 순수 함수 (웹 lib/weather.ts 와 같은 답). 날씨 받기·판단은 서버가 합니다.

import 'models/weather.dart';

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

/// 지금 제주 시각 "2026-12-03T15:20". 한국은 서머타임이 없어 UTC+9 로 고정(기기 시간대와 상관없이)
String jejuNow([DateTime? at]) => (at ?? DateTime.now()).toUtc().add(const Duration(hours: 9)).toIso8601String().substring(0, 16);

/// "2026-12-03T17:24" 에서 min 분 앞 → "2026-12-03T16:40"
String _minutesBefore(String time, int min) =>
    DateTime.parse('$time:00Z').subtract(Duration(minutes: min)).toIso8601String().substring(0, 16);

/// 코스 상세 날씨 칸의 해 한 줄 (웹 lib/weather.ts sunLine 과 같은 답). dark 면 어두울 때 달리는 것이라 불빛 안내.
/// 시각은 모두 "YYYY-MM-DDTHH:MM" 이라 글자 비교가 곧 시간 비교. sun 이 없으면 null(줄을 숨김).
({String text, bool dark})? sunLine(SunTimes? sun, int minutes, String now) {
  if (sun == null) return null;
  final sunset = sun.sunset.substring(11, 16);
  if (now.compareTo(sun.sunset) >= 0) return (text: '일몰 $sunset · 해가 졌어요 — 밝은 옷·불빛을 챙기세요', dark: true);
  if (now.compareTo(sun.sunrise) < 0) {
    return (text: '일출 ${sun.sunrise.substring(11, 16)} · 아직 해가 뜨기 전이에요 — 밝은 옷·불빛을 챙기세요', dark: true);
  }
  final leave = _minutesBefore(sun.sunset, minutes);
  if (now.compareTo(leave) > 0) return (text: '일몰 $sunset · 지금 출발하면 해가 진 뒤에 끝나요 — 불빛을 챙기세요', dark: true);
  return (text: '일몰 $sunset · 이 코스는 예상 시간으로 ${leave.substring(11, 16)} 전에 출발하세요', dark: false);
}
