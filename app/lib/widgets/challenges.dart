// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../challenge.dart';
import '../models/course.dart';
import '../theme.dart';

/// 내 코스 맨 위 "완주 도전" (웹 components/Challenges.tsx 와 같은 모양): 받은 배지는 지도 왕관과 같은 노랑, 아직은 진행 막대.
class Challenges extends StatelessWidget {
  const Challenges({super.key, required this.ran});
  final List<CourseSummary> ran;

  @override
  Widget build(BuildContext context) {
    final list = challenges(ran);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(Icons.workspace_premium, color: AppColors.normal, size: 20),
            const SizedBox(width: 6),
            const Text('완주 도전', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const SizedBox(width: 6),
            Text('${doneCount(list)} / ${list.length}개 받음', style: TextStyle(fontSize: 13, color: AppColors.muted)),
          ],
        ),
        const SizedBox(height: 8),
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(), // 바깥 목록과 함께 스크롤
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 1.75,
          children: [for (final c in list) _Badge(c)],
        ),
      ],
    );
  }
}

class _Badge extends StatelessWidget {
  const _Badge(this.c);
  final Challenge c;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: '${c.title} ${c.done ? '받음' : '아직'}, ${progressText(c)}',
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: c.done ? AppColors.primarySoft : AppColors.surface,
          borderRadius: BorderRadius.circular(AppRadius.card),
          border: Border.all(color: c.done ? AppColors.crown : AppColors.line),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(c.done ? Icons.workspace_premium : Icons.workspace_premium_outlined, size: 16, color: c.done ? AppColors.crown : AppColors.muted),
                const SizedBox(width: 4),
                Expanded(child: Text(c.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700))),
              ],
            ),
            const SizedBox(height: 2),
            Text(c.hint, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11, color: AppColors.muted)),
            const Spacer(),
            ClipRRect(
              borderRadius: BorderRadius.circular(AppRadius.pill),
              child: LinearProgressIndicator(
                value: c.now / c.goal,
                minHeight: 5,
                backgroundColor: AppColors.line,
                color: c.done ? AppColors.crown : AppColors.primary,
              ),
            ),
            const SizedBox(height: 3),
            Align(alignment: Alignment.centerRight, child: Text(progressText(c), style: TextStyle(fontSize: 11, color: AppColors.muted))),
          ],
        ),
      ),
    );
  }
}
