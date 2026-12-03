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
import '../widgets/profile_widgets.dart';
import '../widgets/state_views.dart';

/// 아트런 탭 (웹 /artrun 과 같은 내용): 코스 생성하기 · 단어 넣기 · 도형 고르기 → 후보 3개 비교 · 지도 → GPX
class ArtrunScreen extends StatefulWidget {
  const ArtrunScreen({super.key});

  @override
  State<ArtrunScreen> createState() => _ArtrunScreenState();
}

class _ArtrunScreenState extends State<ArtrunScreen> {
  ArtrunController? _c;
  final _word = TextEditingController();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _c ??= ArtrunController(api: AppScope.of(context).api)..load();
  }

  @override
  void dispose() {
    _c?.dispose();
    _word.dispose();
    super.dispose();
  }

  void _search() {
    FocusScope.of(context).unfocus();
    _c!.search(_word.text);
  }

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    return Scaffold(
      appBar: AppBar(title: const Text('제주 아트런'), actions: const [ProfileButton()]),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: c,
          builder: (context, _) {
            if (c.error != null && c.run == null) return ErrorView(message: c.error!, onRetry: c.load);
            if (c.run == null) return const LoadingView(message: '제주 그림을 길 위에 그리는 중이에요...');
            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
              children: [
                const Text('달린 길이 지도 위에 제주 그림이 돼요.', style: TextStyle(fontSize: 13, color: AppColors.muted)),
                const SizedBox(height: 12),
                _controls(c),
                if (c.notice.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(color: AppColors.primarySoft, borderRadius: BorderRadius.circular(AppRadius.card)),
                    child: Text(c.notice, style: const TextStyle(fontSize: 13)),
                  ),
                ],
                if (c.error != null) ...[
                  const SizedBox(height: 12),
                  Text(c.error!, style: const TextStyle(color: AppColors.hard, fontSize: 13)),
                ],
                const SizedBox(height: 16),
                ..._result(c, c.run!),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _controls(ArtrunController c) {
    final run = c.run;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FilledButton.icon(
          onPressed: c.loading ? null : c.generate,
          icon: const Icon(Icons.auto_awesome, size: 18),
          label: Text(c.loading ? '만드는 중...' : '다시 생성'),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _word,
                maxLength: 20,
                textInputAction: TextInputAction.search,
                onSubmitted: (_) => _search(),
                decoration: const InputDecoration(hintText: '제주 단어 (예: 귤, 해녀, 조랑말)', counterText: '', isDense: true),
              ),
            ),
            const SizedBox(width: 8),
            OutlinedButton(onPressed: c.loading ? null : _search, child: const Text('그리기')),
          ],
        ),
        const SizedBox(height: 10),
        SizedBox(
          height: 40,
          child: ListView(
            scrollDirection: Axis.horizontal,
            children: [
              for (final s in c.shapes)
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    selected: run?.shape.key == s.key,
                    onSelected: c.loading ? null : (_) => c.pickShape(s.key),
                    avatar: ShapeIcon(outline: s.outline, size: 18, color: run?.shape.key == s.key ? Colors.white : AppColors.primary),
                    label: Text(s.name),
                  ),
                ),
            ],
          ),
        ),
        if (c.zones.length > 1) ...[
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              const Text('구역', style: TextStyle(fontSize: 13, color: AppColors.muted)),
              for (final z in c.zones)
                ChoiceChip(
                  selected: c.zone == z.key,
                  onSelected: c.loading ? null : (_) => c.setZone(z.key),
                  label: Text(z.name),
                ),
            ],
          ),
        ],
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
        Flexible(child: Text(run.zone.name, style: const TextStyle(fontSize: 13, color: AppColors.muted), overflow: TextOverflow.ellipsis)),
      ],
    );
    if (cand == null) {
      return [title, EmptyView(message: '${run.zone.name}에는 ${run.shape.name} 코스를 만들지 못했어요.\n다른 구역이나 도형을 골라 보세요.')];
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
              courseGpx(name: name, path: cand.path, profile: const [], url: '${Config.webUrl}/artrun?shape=${run.shape.key}&zone=${run.zone.key}'),
            );
          },
          icon: const Icon(Icons.download, size: 18),
          label: const Text('GPX 내보내기'),
        ),
      ),
      const SizedBox(height: 12),
      for (final t in const [
        '도형은 미리 그린 제주 그림을 실제 걷는 길 위에 크기·회전·위치를 바꿔 가며 가장 잘 맞는 자리에 놓은 거예요.',
        '완성도: 원래 도형(점선)과 달릴 길이 40m 안으로 겹치는 정도예요. 차도: 큰 찻길 위를 달리는 비율(40% 넘는 후보는 뺐어요).',
        '아직 길 안내는 없어요. GPX 를 워치·러닝 앱에 넣어 따라 달리세요. 밤에는 밝은 큰길로, 찻길은 인도로 달려 주세요.',
      ])
        Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Text('· $t', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
        ),
      Text(run.source, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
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
      Text(label, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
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
                            style: const TextStyle(fontWeight: FontWeight.w500, color: AppColors.muted, fontSize: 13),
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
                            style: road.caution ? const TextStyle(color: AppColors.hard, fontWeight: FontWeight.w700) : null,
                          ),
                        ],
                      ),
                      style: const TextStyle(fontSize: 13, color: AppColors.muted),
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
