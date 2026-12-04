// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../brand.dart';
import '../offline.dart';
import '../theme.dart';

/// 코스 상세의 "오프라인 저장" 칸: 저장 전(버튼) · 받는 중(진행률) · 저장됨(용량·날짜 · 지우기) · 실패(다시 시도).
/// ♥ 를 눌러도 자동으로 받지 않습니다 — 데이터 요금이 들 수 있고, 지도 타일 서버에 필요한 만큼만 받으려고.
class OfflineSaveCard extends StatelessWidget {
  const OfflineSaveCard({super.key, required this.courseId});
  final int courseId;

  @override
  Widget build(BuildContext context) {
    final offline = AppScope.of(context).offline;
    if (offline == null) return const SizedBox.shrink();
    return ListenableBuilder(
      listenable: offline,
      builder: (context, _) {
        final small = TextStyle(fontSize: 12, color: AppColors.muted);
        final saved = offline.entry(courseId);
        final progress = offline.progress(courseId);
        final error = offline.error(courseId);
        final List<Widget> rows;
        if (progress != null) {
          rows = [
            Text('${OfflineText.saving} ${(progress * 100).round()}%', style: const TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            LinearProgressIndicator(value: progress, borderRadius: BorderRadius.circular(AppRadius.pill)),
          ];
        } else if (saved != null) {
          rows = [
            Row(
              children: [
                const Icon(Icons.download_done, color: AppColors.primary, size: 20),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    '${OfflineText.saved} · ${formatBytes(saved.bytes)} · ${formatSavedDate(saved.savedAt)}',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
                if (offline.isStale(courseId))
                  TextButton(onPressed: () => offline.save(courseId), child: const Text(OfflineText.resave)),
                TextButton(onPressed: () => offline.remove(courseId), child: const Text(OfflineText.remove)),
              ],
            ),
            if (offline.isStale(courseId)) Text(OfflineText.stale, style: small),
          ];
        } else {
          rows = [
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton.icon(
                onPressed: () => offline.save(courseId),
                icon: const Icon(Icons.download_for_offline_outlined, size: 18),
                label: Text(error == null ? OfflineText.save : OfflineText.retry),
              ),
            ),
            const SizedBox(height: 6),
            if (error != null)
              Text(error, style: TextStyle(fontSize: 12, color: AppColors.hard))
            else
              Text(OfflineText.hint, style: small),
          ];
        }
        return Card(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 10, 8, 10),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: rows),
          ),
        );
      },
    );
  }
}

/// 저장본으로 연 코스 위에 띄우는 줄: "오프라인 저장본이에요 (2026. 12. 3. 저장)"
class OfflineBanner extends StatelessWidget {
  const OfflineBanner({super.key, required this.savedAt});
  final DateTime savedAt;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(color: AppColors.primarySoft, borderRadius: BorderRadius.circular(AppRadius.card)),
      child: Row(
        children: [
          const Icon(Icons.cloud_off, size: 18, color: AppColors.primary),
          const SizedBox(width: 8),
          Expanded(
            child: Text(OfflineText.banner(formatSavedDate(savedAt)), style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.primary)),
          ),
        ],
      ),
    );
  }
}
