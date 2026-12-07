// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../brand.dart';
import '../controllers/watch_controller.dart';
import '../models/course.dart';
import '../run.dart' show formatClock, formatRunKm, formatRunPace;
import '../theme.dart';
import '../watch.dart';
import 'state_views.dart';

/// 내 코스의 "워치 기록" 칸: Health Connect 상태마다 안내 · 버튼, 읽으면 최근 달리기 카드들.
/// 카드: 날짜 · 거리 · 시간 · 평균 페이스 · 평균 심박 · 기록한 곳, 코스를 한 바퀴 돌았으면 그 코스(눌러서 상세).
class WatchRuns extends StatelessWidget {
  const WatchRuns({super.key, required this.controller, required this.onOpen});
  final WatchController controller;
  final void Function(CourseSummary) onOpen;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        final c = controller;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.watch, color: AppColors.primary, size: 20),
                const SizedBox(width: 6),
                const Text(WatchText.title, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                if (c.state == WatchState.ready && c.runs.isNotEmpty) ...[
                  const SizedBox(width: 6),
                  Text('최근 $watchDays일 ${c.runs.length}번', style: TextStyle(fontSize: 13, color: AppColors.muted)),
                ],
              ],
            ),
            const SizedBox(height: 8),
            switch (c.state) {
              WatchState.loading => const SizedBox(height: 140, child: LoadingView(message: WatchText.loading)),
              WatchState.unavailable => _Card(child: _Note(text: WatchText.unavailable)),
              WatchState.needsUpdate => _Card(
                child: _Note(text: WatchText.needsUpdate, actions: [
                  FilledButton(onPressed: c.install, child: const Text(WatchText.install)),
                  TextButton(onPressed: c.load, child: const Text(WatchText.recheck)),
                ]),
              ),
              // 권한 설명: 무엇을 왜 읽는지 먼저 보여 주고, 눌렀을 때만 Health Connect 권한 창을 띄움
              WatchState.needsAccess => _Card(
                child: _Note(text: '${WatchText.intro}\n${WatchText.what}', actions: [
                  FilledButton.icon(onPressed: c.connect, icon: const Icon(Icons.sync), label: const Text(WatchText.connect)),
                ]),
              ),
              WatchState.denied => _Card(
                child: _Note(text: WatchText.denied, color: AppColors.hard, actions: [
                  FilledButton(onPressed: c.connect, child: const Text(WatchText.retryAccess)),
                ]),
              ),
              WatchState.error => _Card(
                child: _Note(text: WatchText.error, color: AppColors.hard, actions: [
                  TextButton(onPressed: c.load, child: const Text(WatchText.retry)),
                ]),
              ),
              WatchState.ready when c.runs.isEmpty => _Card(
                child: _Note(text: WatchText.empty, actions: [TextButton(onPressed: c.load, child: const Text(WatchText.recheck))]),
              ),
              WatchState.ready => Column(
                children: [
                  for (final r in c.runs) ...[
                    _RunCard(run: r, matched: c.matched[r.id] ?? const [], onOpen: onOpen),
                    const SizedBox(height: 8),
                  ],
                ],
              ),
            },
          ],
        );
      },
    );
  }
}

class _RunCard extends StatelessWidget {
  const _RunCard({required this.run, required this.matched, required this.onOpen});
  final WatchRun run;
  final List<CourseSummary> matched;
  final void Function(CourseSummary) onOpen;

  @override
  Widget build(BuildContext context) {
    final bpm = averageBpm(run.heartRates);
    final from = sourceLabel(run);
    return _Card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(formatRunDate(run.start), style: const TextStyle(fontWeight: FontWeight.w700)),
          if (from.isNotEmpty) Text(from, style: TextStyle(fontSize: 12, color: AppColors.muted)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 16,
            runSpacing: 6,
            children: [
              _Stat(label: '거리', value: formatRunKm(runDistanceM(run))),
              _Stat(label: '시간', value: formatClock(run.duration)),
              _Stat(label: '평균 페이스', value: formatRunPace(runPace(run))),
              _Stat(label: '평균 심박', value: bpm == null ? '-' : '$bpm bpm'),
            ],
          ),
          if (run.routeNeedsConsent) ...[
            const SizedBox(height: 8),
            Text(WatchText.routeConsent, style: TextStyle(fontSize: 12, color: AppColors.muted)),
          ],
          if (matched.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(WatchText.matched(matched.map((c) => c.name).join(' · ')), style: TextStyle(fontSize: 13, color: AppColors.primary)),
            Wrap(
              spacing: 6,
              children: [for (final m in matched) ActionChip(avatar: const Icon(Icons.check, size: 16), label: Text(m.name), onPressed: () => onOpen(m))],
            ),
          ],
        ],
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(label, style: TextStyle(fontSize: 12, color: AppColors.muted)),
      Text(value, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
    ],
  );
}

class _Note extends StatelessWidget {
  const _Note({required this.text, this.color, this.actions = const []});
  final String text;
  final Color? color;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(text, style: TextStyle(fontSize: 13, color: color ?? AppColors.muted)),
      if (actions.isNotEmpty) ...[const SizedBox(height: 10), Wrap(spacing: 8, runSpacing: 8, children: actions)],
    ],
  );
}

class _Card extends StatelessWidget {
  const _Card({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(AppRadius.card),
      border: Border.all(color: AppColors.line),
    ),
    child: child,
  );
}
