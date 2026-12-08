// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../format.dart';
import '../models/course.dart';
import '../theme.dart';
import 'course_card.dart';

/// 짧게 달리기: 원래 코스 / 줄인 왕복 버전들 중 하나를 고르는 칩.
/// 칩마다 거리 · 다시 매긴 난이도 · 오르막을 함께 보여 줌 — 길을 줄여도 오르막이 몰린 코스는 쉬워지지 않아서,
/// 난이도만 따로 고르게 하면 "쉬움" 이 없을 때가 있음.
/// 평소에는 지금 고른 것 한 줄만 보여 상세 화면을 짧게 두고, 그 줄을 누를 때만 펼침.
/// 펼친 목록은 거리 짧은 순 한 줄에 하나 — 거리 · 난이도 · 오르막 칸을 열 맞춰 견주기 쉽게.
class ShortCoursePicker extends StatefulWidget {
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
  State<ShortCoursePicker> createState() => _ShortCoursePickerState();
}

class _ShortCoursePickerState extends State<ShortCoursePicker> {
  bool _open = false;

  // (km, 거리, 난이도, 오르막) — km 가 null 이면 원래 코스
  List<(int?, int, String, int)> get _items {
    final c = widget.course;
    return [
      (null, c.distanceM, c.difficulty, c.ascentM),
      for (final o in c.shortOptions) (o.km, o.distanceM, o.difficulty, o.ascentM),
    ]..sort((a, b) => a.$2.compareTo(b.$2)); // 거리 짧은 순 (원래 코스가 가장 길어 맨 아래)
  }

  static String _label(int? km, int distanceM, String difficulty, int ascentM) =>
      '${km == null ? '원래 ' : ''}${formatDistance(distanceM)} · $difficulty · 오르막 ${ascentM}m';

  void _pick(int? km) {
    setState(() => _open = false); // 고르면 다시 한 줄로 접음
    widget.onSelect(km);
  }

  @override
  Widget build(BuildContext context) {
    final muted = TextStyle(fontSize: 12, color: AppColors.muted);
    final items = _items;
    // 고른 km 가 후보에 없으면(그럴 일은 드물지만) 원래 코스 줄을 보여 줌
    final current = items.firstWhere((e) => e.$1 == widget.selectedKm, orElse: () => items.first);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Text('짧게 달리기', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
            const SizedBox(width: 8),
            if (widget.loading) const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
          ],
        ),
        const SizedBox(height: 2),
        Text('출발점에서 코스를 따라 갔다가 같은 길로 돌아와요. 오르막이 적은 방향으로 골랐어요.', style: muted),
        const SizedBox(height: 8),
        InputChip(
          selected: true,
          showCheckmark: false,
          onPressed: () => setState(() => _open = !_open),
          label: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              // InputChip 은 고른 칩의 흰 글자(secondaryLabelStyle)를 쓰지 않아 직접 흰색으로
              Text(_label(current.$1, current.$2, current.$3, current.$4), style: const TextStyle(color: Colors.white)),
              const SizedBox(width: 4),
              Icon(_open ? Icons.expand_less : Icons.expand_more, size: 18, color: Colors.white),
            ],
          ),
        ),
        if (_open) ...[
          const SizedBox(height: 6),
          Container(
            decoration: BoxDecoration(
              color: AppColors.surface,
              border: Border.all(color: AppColors.line),
              borderRadius: BorderRadius.circular(AppRadius.card),
            ),
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: [
                for (final (i, e) in items.indexed) ...[
                  if (i > 0) Divider(height: 1, color: AppColors.line),
                  _row(e, e.$1 == current.$1),
                ],
              ],
            ),
          ),
        ],
        if (widget.error != null) ...[
          const SizedBox(height: 6),
          Text(widget.error!, style: TextStyle(fontSize: 12, color: AppColors.hard)),
        ],
      ],
    );
  }

  // 한 줄: ✓ · 거리 · (원래/왕복) · 난이도 배지 · 오르막(오른쪽 맞춤). 칸 폭을 고정해 줄마다 열이 맞음.
  Widget _row((int?, int, String, int) e, bool selected) {
    final (km, distanceM, difficulty, ascentM) = e;
    return Material(
      color: selected ? AppColors.primarySoft : Colors.transparent,
      child: InkWell(
        key: ValueKey('short-row-${km ?? 0}'),
        onTap: () => _pick(km),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          child: Row(
            children: [
              SizedBox(width: 24, child: selected ? Icon(Icons.check, size: 18, color: AppColors.primary) : null),
              SizedBox(
                width: 64,
                child: Text(formatDistance(distanceM), style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
              SizedBox(
                width: 40,
                child: Text(km == null ? '원래' : '왕복', style: TextStyle(fontSize: 12, color: AppColors.muted)),
              ),
              SizedBox(width: 64, child: Align(alignment: Alignment.centerLeft, child: DifficultyBadge(value: difficulty))),
              const Spacer(),
              Text('오르막 ${ascentM}m', style: TextStyle(fontSize: 13, color: AppColors.muted)),
            ],
          ),
        ),
      ),
    );
  }
}
