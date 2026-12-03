// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../format.dart';
import '../models/course.dart';
import '../profile.dart';
import '../theme.dart';
import 'course_actions.dart';
import 'course_shape.dart';
import 'rating_stars.dart';

/// 난이도 배지 (쉬움 초록 · 보통 노랑 · 어려움 주황빨강)
class DifficultyBadge extends StatelessWidget {
  const DifficultyBadge({super.key, required this.value});
  final String value;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (difficultyTone(value)) {
      Tone.easy => (AppColors.easy.withValues(alpha: 0.1), AppColors.easy),
      Tone.normal => (AppColors.normal.withValues(alpha: 0.15), AppColors.normalInk),
      Tone.hard => (AppColors.hard.withValues(alpha: 0.1), AppColors.hard),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(AppRadius.pill)),
      child: Text(value, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: fg)),
    );
  }
}

/// 출입 상태 배지 (출입 금지 빨강 · 사유지 주의/일부 통제 노랑 · 확인됨 초록 · 확인 안 됨 회색)
class AccessBadge extends StatelessWidget {
  const AccessBadge({super.key, required this.value});
  final String value;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (accessTone(value)) {
      AccessTone.closed => (AppColors.hard, AppColors.surface),
      AccessTone.caution => (AppColors.normal.withValues(alpha: 0.15), AppColors.normalInk),
      AccessTone.ok => (AppColors.primarySoft, AppColors.primary),
      AccessTone.unknown => (AppColors.sand, AppColors.muted),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(AppRadius.pill),
        border: accessTone(value) == AccessTone.unknown ? Border.all(color: AppColors.line) : null,
      ),
      child: Text(value, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: fg)),
    );
  }
}

/// 코스 카드 한 장: 번호 · 종류 · 난이도 · 이름 · 거리/시간/오르막 · 안내 줄 · 오른쪽 코스 모양 그림(사진은 쓰지 않음)
class CourseCard extends StatelessWidget {
  const CourseCard({super.key, required this.course, this.index, this.note, this.highlight = false, this.awayFrom = '제주시청', required this.onTap});

  final CourseSummary course;
  final int? index; // 코스 고유 번호(no) — 지도 번호와 같음
  final String? note; // 출발점 거리 대신 보여 줄 글(예: "고른 코스 출발점에서 1.2km")
  final bool highlight; // 지도에서 고른 코스(초록 테두리)
  final String awayFrom; // 출발점 거리를 잰 곳 ("내 위치" · "제주시청")
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final away = note ?? (course.awayM == null ? '' : '출발점까지 ${formatAway(course.awayM, from: awayFrom)}');
    return Card(
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.card),
        side: BorderSide(color: highlight ? AppColors.primary : AppColors.line, width: highlight ? 2 : 1),
      ),
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              if (index != null) ...[
                CircleAvatar(
                  radius: 15,
                  backgroundColor: AppColors.primarySoft,
                  child: Text('$index', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.primary)),
                ),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // 배지가 늘어 좁은 휴대폰에서 넘치지 않게 줄바꿈되는 Wrap
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(kindLabel(course.kind), style: TextStyle(fontSize: 12, color: AppColors.muted)),
                        DifficultyBadge(value: course.difficulty),
                        if (showAccessOnCard(course.access)) AccessBadge(value: course.access),
                        CourseMarkBadges(id: course.id),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      course.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 12,
                      runSpacing: 2,
                      children: [
                        Text(
                          formatDistance(course.distanceM),
                          style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.primary),
                        ),
                        // 내 페이스로 다시 계산한 예상 시간
                        ListenableBuilder(
                          listenable: AppScope.of(context).profile,
                          builder: (context, _) => _Stat(
                            icon: Icons.schedule,
                            text: formatMinutes(personalMinutes(course.distanceM, course.ascentM, AppScope.of(context).profile.profile)),
                          ),
                        ),
                        _Stat(icon: Icons.trending_up, text: '${course.ascentM}m'),
                        // 후기 평균 별점 "★4.5 (3)" — 후기가 없으면 숨김
                        if (course.reviewCount > 0) RatingSummary(avg: course.ratingAvg, count: course.reviewCount),
                      ],
                    ),
                    if (away.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(away, style: TextStyle(fontSize: 12, color: AppColors.muted)),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: SizedBox(width: 92, height: 92, child: CourseShapeView(shape: course.shape, oreums: course.viaOreums, label: course.name)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: AppColors.muted),
        const SizedBox(width: 3),
        Text(text, style: TextStyle(fontSize: 13, color: AppColors.muted)),
      ],
    );
  }
}
