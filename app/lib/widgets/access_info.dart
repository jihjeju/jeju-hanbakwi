// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../format.dart';
import '../models/course.dart';
import '../theme.dart';
import 'course_card.dart';

/// 코스 상세의 "출입 안내": 출입 상태 배지 · 설명 · 근거(설명 · 출처 · 확인한 날) — 웹 AccessInfo 와 같은 내용
class AccessInfo extends StatelessWidget {
  const AccessInfo({super.key, required this.access, required this.notes, required this.onOpen});
  final String access;
  final List<AccessNote> notes;
  final void Function(String url) onOpen; // 출처 링크 열기 (테스트에서 바꿔 끼울 수 있게 밖에서 받음)

  @override
  Widget build(BuildContext context) {
    // 조심해야 할 상태는 테두리 색으로 한 번 더 눈에 띄게
    final border = switch (accessTone(access)) {
      AccessTone.closed => AppColors.hard,
      AccessTone.caution => AppColors.normal,
      _ => AppColors.line,
    };
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadius.card),
        border: Border.all(color: border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Text('출입 안내', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
              const SizedBox(width: 8),
              AccessBadge(value: access),
            ],
          ),
          const SizedBox(height: 6),
          Text(accessHelp[access] ?? accessHelp['확인 안 됨']!, style: const TextStyle(fontSize: 13, color: AppColors.muted)),
          for (final n in notes) ...[
            const SizedBox(height: 8),
            Text(n.text, style: const TextStyle(fontSize: 13, height: 1.4)),
            Row(
              children: [
                if (isLink(n.source))
                  InkWell(
                    onTap: () => onOpen(n.source),
                    child: const Text(
                      '출처',
                      style: TextStyle(fontSize: 12, color: AppColors.muted, decoration: TextDecoration.underline),
                    ),
                  )
                else
                  Text(n.source, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                Text(' · ${n.checked} 확인', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
