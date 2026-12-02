// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../config.dart';
import '../course_marks.dart';
import '../models/course.dart';
import '../theme.dart';

/// 코스 상세의 버튼 3개 (웹 CourseActions 와 같음): ♥ 즐겨찾기 · ✓ 뛰어봤어요 · 공유하기.
/// 즐겨찾기·뛰어본 코스는 이 휴대폰에만 저장, 공유는 휴대폰 공유창(카카오톡 등)을 엽니다.
class CourseActions extends StatelessWidget {
  const CourseActions({super.key, required this.course});
  final CourseSummary course;

  @override
  Widget build(BuildContext context) {
    final scope = AppScope.of(context);
    final marks = scope.marks;
    return ListenableBuilder(
      listenable: marks,
      builder: (context, _) {
        final fav = marks.isFav(course.id);
        final ran = marks.isRan(course.id);
        return Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            _ActionButton(
              icon: fav ? Icons.favorite : Icons.favorite_border,
              label: fav ? '즐겨찾기함' : '즐겨찾기',
              on: fav,
              onColor: AppColors.hard,
              filled: false,
              onTap: () => marks.toggleFav(course.id),
            ),
            _ActionButton(
              icon: Icons.check,
              label: ran ? '뛰어봤어요' : '뛰어봤어요 체크',
              on: ran,
              onColor: AppColors.primary,
              filled: true,
              onTap: () => marks.toggleRan(course.id),
            ),
            _ActionButton(
              icon: Icons.share_outlined,
              label: '공유하기',
              on: false,
              onColor: AppColors.primary,
              filled: false,
              onTap: () {
                final s = shareText(course, Config.webUrl);
                scope.share(s.text, s.subject);
              },
            ),
          ],
        );
      },
    );
  }
}

class _ActionButton extends StatelessWidget {
  const _ActionButton({required this.icon, required this.label, required this.on, required this.onColor, required this.filled, required this.onTap});
  final IconData icon;
  final String label;
  final bool on;
  final Color onColor;
  final bool filled; // 켜졌을 때 바탕을 채움(뛰어봤어요), 아니면 옅게(즐겨찾기)
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final fg = on ? (filled ? Colors.white : onColor) : AppColors.ink;
    final bg = on ? (filled ? onColor : onColor.withValues(alpha: 0.1)) : AppColors.surface;
    return Semantics(
      button: true,
      toggled: label == '공유하기' ? null : on,
      child: Material(
        color: bg,
        shape: StadiumBorder(side: BorderSide(color: on ? onColor : AppColors.line)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 16, color: fg),
                const SizedBox(width: 6),
                Text(label, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: fg)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// 코스 카드의 작은 표시: ♥(즐겨찾기) · ✓ 뛰어봄. 저장된 표시를 읽어 보여 주기만 합니다.
class CourseMarkBadges extends StatelessWidget {
  const CourseMarkBadges({super.key, required this.id});
  final int id;

  @override
  Widget build(BuildContext context) {
    final marks = AppScope.of(context).marks;
    return ListenableBuilder(
      listenable: marks,
      builder: (context, _) {
        final fav = marks.isFav(id), ran = marks.isRan(id);
        if (!fav && !ran) return const SizedBox.shrink();
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (fav) const Icon(Icons.favorite, size: 14, color: AppColors.hard, semanticLabel: '즐겨찾기'),
            if (fav && ran) const SizedBox(width: 4),
            if (ran)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1),
                decoration: BoxDecoration(color: AppColors.primary, borderRadius: BorderRadius.circular(AppRadius.pill)),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.check, size: 11, color: Colors.white),
                    SizedBox(width: 2),
                    Text('뛰어봄', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white)),
                  ],
                ),
              ),
          ],
        );
      },
    );
  }
}
