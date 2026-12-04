// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../brand.dart';
import '../controllers/today_controller.dart';
import '../format.dart';
import '../models/course.dart';
import '../theme.dart';
import '../weather.dart';
import 'course_card.dart';
import 'weather_card.dart';

/// 첫 화면 "오늘 달리기 좋은 코스" (웹 components/TodayPick.tsx 와 같은 내용):
/// 기준 위치 날씨 · 판단 배지 · 고른 까닭 한 줄 · 코스 3개(누르면 상세) · 출처. 보여 줄 것이 없으면 아무것도 그리지 않음.
class TodayCard extends StatelessWidget {
  const TodayCard({super.key, required this.c, required this.awayFrom, required this.onOpen});
  final TodayController c;
  final String awayFrom; // "제주시청" · "내 위치"
  final void Function(CourseSummary course) onOpen;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: c,
      builder: (context, _) {
        if (!c.visible) return const SizedBox.shrink();
        final t = c.today!;
        final muted = TextStyle(fontSize: 12, color: AppColors.muted);
        return Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 8),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(AppRadius.card),
              border: Border.all(color: AppColors.line),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // 제목·날씨는 Wrap: 글자를 크게 쓰면 한 줄에 안 들어가서 날씨가 다음 줄로 내려감
                Row(
                  children: [
                    Expanded(
                      child: Wrap(
                        spacing: 8,
                        runSpacing: 2,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          const Text(TodayPickText.title, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(weatherIcon(t.now.icon), size: 16, color: AppColors.primary, semanticLabel: t.now.label),
                              const SizedBox(width: 3),
                              Text('${t.now.label} ${formatTemp(t.now.temp)}', style: muted),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 6),
                    RunLevelBadge(level: t.level, small: true),
                  ],
                ),
                const SizedBox(height: 6),
                Text(t.reason, style: const TextStyle(fontSize: 13, height: 1.4)),
                const SizedBox(height: 2),
                for (final (i, course) in t.items.indexed) ...[
                  if (i > 0) Divider(height: 1, color: AppColors.line),
                  InkWell(
                    onTap: () => onOpen(course),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                // 두 줄까지: 글자를 크게 쓰면 한 줄로는 코스 이름이 "…" 로 잘렸음
                                Text(course.name, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600), maxLines: 2, overflow: TextOverflow.ellipsis),
                                Text(
                                  [
                                    formatDistance(course.distanceM),
                                    '오르막 ${course.ascentM}m',
                                    if (course.awayM != null) formatAway(course.awayM, from: awayFrom),
                                  ].join(' · '),
                                  style: muted,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 6),
                          DifficultyBadge(value: course.difficulty),
                          Icon(Icons.chevron_right, size: 18, color: AppColors.muted),
                        ],
                      ),
                    ),
                  ),
                ],
                Align(alignment: Alignment.centerRight, child: Text(t.source, style: muted.copyWith(fontSize: 10))),
              ],
            ),
          ),
        );
      },
    );
  }
}
