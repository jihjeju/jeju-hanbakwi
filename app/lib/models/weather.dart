// 오늘 달리기 날씨 (docs/api.md 의 GET /weather): 코스 출발점의 지금과 앞으로 6시간 + 달리기 판단 + 일출·일몰.
// 첫 화면 "오늘 달리기 좋은 코스"(GET /courses/today)도 여기에 둡니다.

import 'course.dart';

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

/// 오늘(제주 시각) 해 뜨는·지는 시각 "2026-12-03T17:24"
class SunTimes {
  const SunTimes({required this.sunrise, required this.sunset});
  final String sunrise;
  final String sunset;

  /// 없거나 모양이 다르면 null (해 줄만 숨기고 날씨는 그대로)
  static SunTimes? tryParse(Object? j) {
    if (j is! Map || j['sunrise'] is! String || j['sunset'] is! String) return null;
    return SunTimes(sunrise: j['sunrise'] as String, sunset: j['sunset'] as String);
  }
}

class Weather {
  const Weather({required this.now, required this.hours, required this.level, required this.advice, required this.source, this.sun});
  final WeatherNow now;
  final List<WeatherHour> hours; // 앞으로 6시간
  final String level; // good(달리기 좋음) · caution(조심) · bad(오늘은 쉬기 권함)
  final String advice; // 그 까닭 한 줄
  final String source; // 출처 (꼭 보여 줌)
  final SunTimes? sun; // 오늘 일출·일몰 (모르면 null)

  factory Weather.fromJson(Map<String, dynamic> j) => Weather(
    now: WeatherNow.fromJson(j['now'] as Map<String, dynamic>),
    hours: [for (final h in (j['hours'] as List)) WeatherHour.fromJson(h as Map<String, dynamic>)],
    level: j['level'] as String,
    advice: j['advice'] as String,
    source: j['source'] as String,
    sun: SunTimes.tryParse(j['sun']),
  );
}

/// 첫 화면 "오늘 달리기 좋은 코스": 기준 위치 날씨로 서버가 고른 코스 3개 + 까닭 한 줄
class TodayCourses {
  const TodayCourses({required this.level, required this.reason, required this.now, required this.items, required this.source});
  final String level; // good · caution · bad
  final String reason; // "바람이 강해 짧고 완만한 코스를 골랐어요."
  final WeatherNow now;
  final List<CourseSummary> items;
  final String source;

  factory TodayCourses.fromJson(Map<String, dynamic> j) => TodayCourses(
    level: j['level'] as String,
    reason: j['reason'] as String,
    now: WeatherNow.fromJson(j['now'] as Map<String, dynamic>),
    items: [for (final c in (j['items'] as List)) CourseSummary.fromJson(c as Map<String, dynamic>)],
    source: j['source'] as String,
  );
}
