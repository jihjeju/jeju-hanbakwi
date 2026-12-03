// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../config.dart';
import '../controllers/artrun_controller.dart';
import '../format.dart';
import '../gpx.dart';
import '../models/artrun.dart';
import '../theme.dart';
import '../widgets/artrun_map.dart';
import '../widgets/home_button.dart';
import '../widgets/profile_widgets.dart';
import '../widgets/theme_switch.dart';
import '../widgets/state_views.dart';

/// 아트런 탭 (웹 /artrun 과 같은 내용): 코스 생성하기 · 단어 넣기 · 도형 고르기 → 후보 3개 비교 · 지도 → GPX
class ArtrunScreen extends StatefulWidget {
  const ArtrunScreen({super.key});

  @override
  State<ArtrunScreen> createState() => _ArtrunScreenState();
}

class _ArtrunScreenState extends State<ArtrunScreen> {
  ArtrunController? _c;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final scope = AppScope.of(context);
    _c ??= ArtrunController(api: scope.api, locate: scope.locate);
  }

  @override
  void dispose() {
    _c?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    return Scaffold(
      appBar: AppBar(title: const Text('제주 아트런'), actions: const [HomeButton(), ThemeSwitch(), ProfileButton()]),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: c,
          builder: (context, _) {
            final run = c.run;
            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
              children: [
                Text('달린 길이 지도 위에 제주 그림이 돼요.', style: TextStyle(fontSize: 13, color: AppColors.muted)),
                const SizedBox(height: 12),
                _controls(c),
                if (c.error != null) ...[
                  const SizedBox(height: 12),
                  Text(c.error!, style: TextStyle(color: AppColors.hard, fontSize: 13)),
                ],
                const SizedBox(height: 16),
                if (run == null && c.loading)
                  const Padding(padding: EdgeInsets.only(top: 40), child: LoadingView(message: '제주 그림을 길 위에 그리는 중이에요...'))
                else if (run == null)
                  const EmptyView(
                    message: '아트런 만들기를 눌러 보세요.\n귤 · 돌하르방 · 조랑말 · 동백 … 제주 그림 하나를 길 위에 그려 드려요.',
                    icon: Icons.gesture,
                  )
                else
                  ..._result(c, run),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _controls(ArtrunController c) {
    final String note;
    if (!c.useMine) {
      note = '내 위치를 켜지 않으면 제주 시내 코스 중에서 골라요.';
    } else if (c.locating) {
      note = '내 위치를 찾는 중이에요...';
    } else if (c.locateError != null) {
      note = c.locateError!;
    } else {
      note = '내 위치에서 출발해 한 바퀴 돌아오는 코스를 만들어요. (위치는 저장하지 않아요)';
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            FilterChip(
              selected: c.useMine,
              onSelected: (_) => c.toggleMine(),
              avatar: Icon(Icons.my_location, size: 18, color: c.useMine ? Colors.white : AppColors.primary),
              label: const Text('내 위치'),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: FilledButton.icon(
                onPressed: c.canMake ? c.make : null,
                icon: const Icon(Icons.auto_awesome, size: 18),
                label: Text(c.loading ? '만드는 중...' : '아트런 만들기'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Text(note, style: TextStyle(fontSize: 12, color: c.locateError != null && c.useMine ? AppColors.hard : AppColors.muted)),
      ],
    );
  }

  List<Widget> _result(ArtrunController c, ArtRun run) {
    final cand = c.candidate;
    final title = Row(
      children: [
        ShapeIcon(outline: run.shape.outline, size: 30),
        const SizedBox(width: 8),
        Text('${run.shape.name} 아트런', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
        const SizedBox(width: 6),
        Flexible(child: Text(run.zone.name, style: TextStyle(fontSize: 13, color: AppColors.muted), overflow: TextOverflow.ellipsis)),
      ],
    );
    if (cand == null) {
      return [title, EmptyView(message: '${run.zone.name} 근처에는 ${run.shape.name} 모양을 그리지 못했어요.\n길이 듬성듬성한 곳이에요. 아트런 만들기를 다시 눌러 보세요.')];
    }
    return [
      title,
      const SizedBox(height: 10),
      ClipRRect(
        borderRadius: BorderRadius.circular(AppRadius.card),
        child: SizedBox(
          height: 320,
          child: ArtrunMap(key: ValueKey('${run.shape.key}:${run.zone.key}:${cand.rank}'), path: cand.path, target: cand.target),
        ),
      ),
      const SizedBox(height: 6),
      const Row(
        children: [
          _Legend(color: AppColors.primary, label: '달릴 길'),
          SizedBox(width: 12),
          _Legend(color: AppColors.accent, label: '원래 도형(점선)'),
        ],
      ),
      const SizedBox(height: 12),
      for (final k in run.candidates) _CandidateCard(cand: k, selected: k.rank == cand.rank, onTap: () => c.pick(k.rank)),
      const SizedBox(height: 4),
      Align(
        alignment: Alignment.centerLeft,
        child: OutlinedButton.icon(
          onPressed: () {
            final name = artrunName(run.shape.name, run.zone.name, cand.rank);
            AppScope.of(context).shareFile(
              gpxFileName(name),
              courseGpx(name: name, path: cand.path, profile: const [], url: '${Config.webUrl}/artrun'),
            );
          },
          icon: const Icon(Icons.download, size: 18),
          label: const Text('GPX 내보내기'),
        ),
      ),
      const SizedBox(height: 12),
      for (final t in const [
        '미리 그린 제주 그림을 실제 걷는 길 위에 크기·회전·위치를 바꿔 가며 가장 잘 맞게 놓은 거예요.',
        '완성도: 원래 도형(점선)과 달릴 길이 40m 안으로 겹치는 정도예요. 차도: 큰 찻길 위를 달리는 비율(40% 넘는 후보는 뺐어요).',
        '아직 길 안내는 없어요. GPX 를 워치·러닝 앱에 넣어 따라 달리세요. 밤에는 밝은 큰길로, 찻길은 인도로 달려 주세요.',
      ])
        Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Text('· $t', style: TextStyle(fontSize: 12, color: AppColors.muted)),
        ),
      Text(run.source, style: TextStyle(fontSize: 12, color: AppColors.muted)),
    ];
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.color, required this.label});
  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Container(width: 18, height: 4, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(2))),
      const SizedBox(width: 4),
      Text(label, style: TextStyle(fontSize: 12, color: AppColors.muted)),
    ],
  );
}

class _CandidateCard extends StatelessWidget {
  const _CandidateCard({required this.cand, required this.selected, required this.onTap});
  final ArtCandidate cand;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final road = artRoadLabel(cand.bigRoadPct);
    return Card(
      color: selected ? AppColors.primarySoft : null,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.card),
        side: BorderSide(color: selected ? AppColors.primary : AppColors.line, width: selected ? 2 : 1),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppRadius.card),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              CircleAvatar(
                radius: 15,
                backgroundColor: AppColors.primary,
                child: Text('${cand.rank}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text.rich(
                      TextSpan(
                        text: '완성도 ${cand.score}%',
                        style: const TextStyle(fontWeight: FontWeight.w800),
                        children: [
                          TextSpan(
                            text: ' · ${artScoreLabel(cand.score)}',
                            style: TextStyle(fontWeight: FontWeight.w500, color: AppColors.muted, fontSize: 13),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text.rich(
                      TextSpan(
                        text: '${formatDistance(cand.distanceM)} · 약 ${cand.minutes}분 · ${cand.kcal}kcal · ',
                        children: [
                          TextSpan(
                            text: road.text,
                            style: road.caution ? TextStyle(color: AppColors.hard, fontWeight: FontWeight.w700) : null,
                          ),
                        ],
                      ),
                      style: TextStyle(fontSize: 13, color: AppColors.muted),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
