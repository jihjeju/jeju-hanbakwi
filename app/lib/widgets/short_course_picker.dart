// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../format.dart';
import '../models/course.dart';
import '../theme.dart';

/// 짧게 달리기: 원래 코스 / 줄인 왕복 버전들 중 하나를 고르는 칩.
/// 칩마다 거리 · 다시 매긴 난이도 · 오르막을 함께 보여 줌 — 길을 줄여도 오르막이 몰린 코스는 쉬워지지 않아서,
/// 난이도만 따로 고르게 하면 "쉬움" 이 없을 때가 있음.
class ShortCoursePicker extends StatelessWidget {
  const ShortCoursePicker({
    super.key,
    required this.course,
    required this.selectedKm,
    required this.onSelect,
    this.loading = false,
    this.error,
  });

  final Course course; // 원래 코스 (shortOptions 가 있는)
  final int? selectedKm; // null = 원래 코스
  final ValueChanged<int?> onSelect;
  final bool loading;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final muted = TextStyle(fontSize: 12, color: AppColors.muted);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Text('짧게 달리기', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
            const SizedBox(width: 8),
            if (loading) const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
          ],
        ),
        const SizedBox(height: 2),
        Text('출발점에서 코스를 따라 갔다가 같은 길로 돌아와요. 오르막이 적은 방향으로 골랐어요.', style: muted),
        const SizedBox(height: 8),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            _chip('원래 ', course.distanceM, course.difficulty, course.ascentM, null),
            for (final o in course.shortOptions) _chip('', o.distanceM, o.difficulty, o.ascentM, o.km),
          ],
        ),
        if (error != null) ...[
          const SizedBox(height: 6),
          Text(error!, style: TextStyle(fontSize: 12, color: AppColors.hard)),
        ],
      ],
    );
  }

  Widget _chip(String title, int distanceM, String difficulty, int ascentM, int? km) => ChoiceChip(
    selected: selectedKm == km,
    onSelected: (_) => onSelect(km),
    label: Text('$title${formatDistance(distanceM)} · $difficulty · 오르막 ${ascentM}m'),
  );
}
