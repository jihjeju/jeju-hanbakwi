// 오늘 달리기 날씨 (docs/api.md 의 GET /weather): 코스 출발점의 지금과 앞으로 6시간 + 달리기 판단.

double? _d(Object? v) => v == null ? null : (v as num).toDouble();
int? _i(Object? v) => v == null ? null : (v as num).toInt();

class WeatherNow {
  const WeatherNow({required this.time, required this.label, required this.icon, this.temp, this.feels, this.windMs, this.gustMs, this.rainProb});
  final String time; // 2026-12-03T15:00 (제주 시각)
  final String label; // 구름 조금
  final String icon; // sun · cloud · rain · snow · fog · storm
  final double? temp; // °C
  final double? feels; // 체감 °C
  final double? windMs; // 바람 m/s
  final double? gustMs; // 돌풍 m/s
  final int? rainProb; // 강수 확률 %

  factory WeatherNow.fromJson(Map<String, dynamic> j) => WeatherNow(
    time: j['time'] as String,
    label: j['label'] as String,
    icon: j['icon'] as String,
    temp: _d(j['temp']),
    feels: _d(j['feels']),
    windMs: _d(j['wind_ms']),
    gustMs: _d(j['gust_ms']),
    rainProb: _i(j['rain_prob']),
  );
}

class WeatherHour {
  const WeatherHour({required this.time, required this.label, required this.icon, this.temp, this.windMs, this.rainProb});
  final String time;
  final String label;
  final String icon;
  final double? temp;
  final double? windMs;
  final int? rainProb;

  factory WeatherHour.fromJson(Map<String, dynamic> j) => WeatherHour(
    time: j['time'] as String,
    label: j['label'] as String,
    icon: j['icon'] as String,
    temp: _d(j['temp']),
    windMs: _d(j['wind_ms']),
    rainProb: _i(j['rain_prob']),
  );
}

class Weather {
  const Weather({required this.now, required this.hours, required this.level, required this.advice, required this.source});
  final WeatherNow now;
  final List<WeatherHour> hours; // 앞으로 6시간
  final String level; // good(달리기 좋음) · caution(조심) · bad(오늘은 쉬기 권함)
  final String advice; // 그 까닭 한 줄
  final String source; // 출처 (꼭 보여 줌)

  factory Weather.fromJson(Map<String, dynamic> j) => Weather(
    now: WeatherNow.fromJson(j['now'] as Map<String, dynamic>),
    hours: [for (final h in (j['hours'] as List)) WeatherHour.fromJson(h as Map<String, dynamic>)],
    level: j['level'] as String,
    advice: j['advice'] as String,
    source: j['source'] as String,
  );
}
