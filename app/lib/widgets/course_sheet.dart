// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../format.dart';
import '../app_scope.dart';
import '../models/course.dart';
import '../profile.dart';
import '../theme.dart';
import 'course_card.dart';
import 'course_shape.dart';

/// 지도 번호를 누르면 아래에서 올라오는 말풍선(웹의 지도 말풍선과 같은 내용):
/// 코스 모양 그림 → 이름 → 거리·시간·난이도 → "코스 보기" (사진은 쓰지 않음)
Future<void> showCourseSheet(BuildContext context, CourseSummary course, {required VoidCallback onOpen}) {
  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    builder: (sheet) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(AppRadius.card),
              child: SizedBox(height: 160, width: double.infinity, child: CourseShapeView(shape: course.shape, oreums: course.viaOreums, showNames: true, label: course.name)),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Text(kindLabel(course.kind), style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                const SizedBox(width: 8),
                DifficultyBadge(value: course.difficulty),
              ],
            ),
            const SizedBox(height: 4),
            Text(course.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text(
              '${formatDistance(course.distanceM)} · ${formatMinutes(personalMinutes(course.distanceM, course.ascentM, AppScope.of(context).profile.profile))} · ${course.difficulty}',
              style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.primary),
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: () {
                  Navigator.pop(sheet);
                  onOpen();
                },
                child: const Text('코스 보기'),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
