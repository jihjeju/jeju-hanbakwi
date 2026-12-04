import 'dart:async';

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../controllers/weather_controller.dart';
import '../models/weather.dart';
import '../theme.dart';
import '../weather.dart';

/// 날씨 아이콘 (첫 화면 "오늘 달리기 좋은 코스" 카드도 같이 씀)
IconData weatherIcon(String icon) => _icons[icon] ?? Icons.cloud_outlined;

const _icons = {
  'sun': Icons.wb_sunny_outlined,
  'cloud': Icons.cloud_outlined,
  'rain': Icons.umbrella_outlined,
  'snow': Icons.ac_unit,
  'fog': Icons.foggy,
  'storm': Icons.thunderstorm_outlined,
};

/// 코스 상세의 "오늘 달리기 날씨" (웹 components/CourseWeather.tsx 와 같은 내용):
/// 출발점의 지금 날씨 · 달리기 판단 배지 · 까닭 한 줄 · 앞으로 6시간. 날씨가 늦어도 코스 화면은 먼저 보입니다.
class WeatherCard extends StatefulWidget {
  const WeatherCard({super.key, required this.lat, required this.lng, this.minutes, this.clock = jejuNow});
  final double lat;
  final double lng;

  /// 내 페이스로 계산한 이 코스 예상 시간(분). 있으면 "몇 시 전에 출발하세요" 해 줄을 보여 줌
  final int? minutes;

  /// 지금 제주 시각 (시험에서 바꿔 넣음)
  final String Function() clock;

  @override
  State<WeatherCard> createState() => _WeatherCardState();
}

class _WeatherCardState extends State<WeatherCard> {
  WeatherController? _c;
  Timer? _tick; // 해 줄이 시각에 따라 바뀌게 1분마다 다시 그림

  @override
  void initState() {
    super.initState();
    if (widget.minutes != null) _tick = Timer.periodic(const Duration(minutes: 1), (_) => setState(() {}));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _c ??= WeatherController(api: AppScope.of(context).api, lat: widget.lat, lng: widget.lng)..load();
  }

  @override
  void dispose() {
    _tick?.cancel();
    _c?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadius.card),
        border: Border.all(color: AppColors.line),
      ),
      child: ListenableBuilder(
        listenable: c,
        builder: (context, _) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('오늘 달리기 날씨', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            if (c.loading)
              Text('날씨를 불러오는 중이에요...', style: TextStyle(fontSize: 13, color: AppColors.muted))
            else if (c.weather == null)
              Row(
                children: [
                  Expanded(child: Text('지금은 날씨를 불러오지 못했어요.', style: TextStyle(fontSize: 13, color: AppColors.muted))),
                  TextButton(onPressed: c.load, child: const Text('다시 시도')),
                ],
              )
            else
              _Body(w: c.weather!, sun: widget.minutes == null ? null : sunLine(c.weather!.sun, widget.minutes!, widget.clock())),
          ],
        ),
      ),
    );
  }
}

/// 달리기 판단 배지 (좋음 · 조심 · 쉬어요)
class RunLevelBadge extends StatelessWidget {
  const RunLevelBadge({super.key, required this.level, this.small = false});
  final String level;
  final bool small;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (level) {
      'good' => (AppColors.primarySoft, AppColors.primary),
      'bad' => (AppColors.hard.withValues(alpha: 0.12), AppColors.hard),
      _ => (AppColors.normal.withValues(alpha: 0.18), AppColors.normalInk),
    };
    return Container(
      padding: EdgeInsets.symmetric(horizontal: small ? 8 : 10, vertical: small ? 3 : 5),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(AppRadius.pill)),
      child: Text(runLevelLabel(level), style: TextStyle(fontSize: small ? 11 : 13, fontWeight: FontWeight.w700, color: fg)),
    );
  }
}

class _Body extends StatelessWidget {
  const _Body({required this.w, this.sun});
  final Weather w;
  final ({String text, bool dark})? sun; // 해 한 줄 (없으면 숨김)

  @override
  Widget build(BuildContext context) {
    final muted = TextStyle(fontSize: 12, color: AppColors.muted);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(_icons[w.now.icon] ?? Icons.cloud_outlined, size: 34, color: AppColors.primary, semanticLabel: w.now.label),
            const SizedBox(width: 8),
            // 좁은 화면에서도 배지가 밀려나지 않게 날씨 글이 남는 자리만 씀
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(formatTemp(w.now.temp), style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
                  Text('${w.now.label} · 체감 ${formatTemp(w.now.feels)}', style: muted, maxLines: 1, overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
            const SizedBox(width: 6),
            RunLevelBadge(level: w.level),
          ],
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 12,
          children: [
            Row(mainAxisSize: MainAxisSize.min, children: [Icon(Icons.air, size: 16, color: AppColors.muted, semanticLabel: '바람'), const SizedBox(width: 3), Text(formatWind(w.now.windMs, w.now.gustMs), style: const TextStyle(fontSize: 13))]),
            Row(mainAxisSize: MainAxisSize.min, children: [Icon(Icons.water_drop_outlined, size: 16, color: AppColors.muted, semanticLabel: '강수 확률'), const SizedBox(width: 3), Text(formatRain(w.now.rainProb), style: const TextStyle(fontSize: 13))]),
          ],
        ),
        const SizedBox(height: 8),
        Text(w.advice, style: const TextStyle(fontSize: 13, height: 1.4)),
        if (sun != null) ...[
          const SizedBox(height: 6),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(sun!.dark ? Icons.dark_mode_outlined : Icons.wb_twilight, size: 16, color: sun!.dark ? AppColors.hard : AppColors.ink),
              const SizedBox(width: 5),
              Expanded(
                child: Text(
                  sun!.text,
                  style: TextStyle(fontSize: 13, height: 1.4, fontWeight: sun!.dark ? FontWeight.w700 : FontWeight.w400, color: sun!.dark ? AppColors.hard : null),
                ),
              ),
            ],
          ),
        ],
        if (w.hours.isNotEmpty) ...[
          const SizedBox(height: 10),
          Row(
            children: [
              for (final (i, h) in w.hours.indexed) ...[
                if (i > 0) const SizedBox(width: 4),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: BoxDecoration(color: AppColors.sand, borderRadius: BorderRadius.circular(12)),
                    child: Column(
                      children: [
                        Text(hourLabel(h.time), style: muted.copyWith(fontSize: 11), maxLines: 1),
                        const SizedBox(height: 4),
                        Icon(_icons[h.icon] ?? Icons.cloud_outlined, size: 18, color: AppColors.ink, semanticLabel: h.label),
                        const SizedBox(height: 4),
                        Text(formatTemp(h.temp), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                        Text(formatRain(h.rainProb), style: muted.copyWith(fontSize: 11)),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
        ],
        const SizedBox(height: 6),
        Align(alignment: Alignment.centerRight, child: Text(w.source, style: muted.copyWith(fontSize: 10))),
      ],
    );
  }
}
