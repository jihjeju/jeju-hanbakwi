import 'dart:async';

import 'package:flutter/material.dart';

import '../../app_scope.dart';
import '../../controllers/topics_controllers.dart';
import '../../models/spot.dart';
import '../../models/topic.dart';
import '../../theme.dart';
import '../../widgets/spot_image.dart';
import '../../widgets/spot_map.dart';
import '../../widgets/state_views.dart';
import '../spot_detail_screen.dart';
import 'topic_brief.dart';

/// 트윈쉽스 주제: 가기 전에 해안 명소 · 포구를 "미리 한 바퀴" 돌아보는 화면.
class CoastScreen extends StatefulWidget {
  const CoastScreen({super.key, this.topic});

  /// 목록 화면이 이미 받아 둔 주제(조건 묶음용). 없으면 조건 묶음만 빠집니다.
  final Topic? topic;

  @override
  State<CoastScreen> createState() => _CoastScreenState();
}

class _CoastScreenState extends State<CoastScreen> {
  late final CoastController _controller;
  bool _started = false;
  Timer? _timer;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _controller = CoastController(api: AppScope.of(context).api)..load();
  }

  @override
  void dispose() {
    // 화면을 떠난 뒤에도 타이머가 돌며 닫힌 컨트롤러를 건드리지 않게 먼저 끕니다.
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  bool get _playing => _timer != null;

  void _togglePlay() {
    setState(() {
      if (_playing) {
        _timer?.cancel();
        _timer = null;
      } else {
        _timer = Timer.periodic(const Duration(seconds: 4), (_) => _controller.step(1));
      }
    });
  }

  void _openDetail(Spot spot) => SpotDetailScreen.open(context, spotId: spot.id, initial: spot);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('미리 보는 제주 해안')),
      body: SafeArea(
        child: CenteredBody(
          child: ListenableBuilder(
            listenable: _controller,
            builder: (context, _) {
              final c = _controller;
              if (c.loading && c.data == null) return const LoadingView();
              if (c.error != null) return ErrorView(message: c.error!, onRetry: c.load);
              final tour = c.data!;
              if (tour.items.isEmpty) return const EmptyView(message: '보여 드릴 해안 명소가 아직 없어요.', icon: Icons.waves);
              return ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  TopicBriefSection(topic: widget.topic),
                  _chips(tour, c),
                  const SizedBox(height: 16),
                  if (c.current == null)
                    const SizedBox(height: 160, child: EmptyView(message: '이 조건에 맞는 곳이 없어요.\n다른 칩을 눌러 보세요.'))
                  else ...[
                    _tourCard(c),
                    const SizedBox(height: 16),
                    _map(c),
                    const SizedBox(height: 16),
                    _list(c),
                  ],
                  ..._extras(tour),
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  /// 넘겨 보기 아래: 해녀의 바다 낱말 · 보기만 해 주세요 · 공식 안내.
  List<Widget> _extras(CoastTour tour) {
    return [
      const SizedBox(height: 24),
      _heading(tour.story.title),
      Text(tour.story.intro),
      const SizedBox(height: 8),
      for (final w in tour.story.words)
        Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Text.rich(TextSpan(children: [
            TextSpan(text: w.word, style: const TextStyle(fontWeight: FontWeight.w700)),
            TextSpan(text: ' — ${w.meaning}'),
          ])),
        ),
      const SizedBox(height: 24),
      _heading('보기만 해 주세요'),
      for (final m in tour.manners) Padding(padding: const EdgeInsets.only(bottom: 4), child: Text('• $m')),
      const SizedBox(height: 24),
      _heading('가기 전에 공식 안내에서 확인하세요'),
      Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(tour.official.note)),
      for (final l in tour.official.links) UrlText(label: l.label, what: l.what, url: l.url),
    ];
  }

  Widget _heading(String label) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Text(label, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
      );

  Widget _chips(CoastTour tour, CoastController c) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ChoiceChip(label: Text('전체 ${tour.items.length}'), selected: c.section == null, onSelected: (_) => c.setSection(null)),
            for (final s in tour.sections)
              ChoiceChip(
                label: Text('${s.label} ${s.count}'),
                selected: c.section == s.id,
                onSelected: (_) => c.setSection(c.section == s.id ? null : s.id),
              ),
          ],
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final k in tour.kinds)
              ChoiceChip(label: Text(k), selected: c.kind == k, onSelected: (_) => c.setKind(c.kind == k ? null : k)),
          ],
        ),
      ],
    );
  }

  Widget _tourCard(CoastController c) {
    final item = c.current!;
    final spot = item.spot;
    final total = c.visible.length;
    return Card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SpotImage(spot: spot, height: 220, iconSize: 64),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(spot.title, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
                    ),
                    Chip(label: Text(item.kind)),
                  ],
                ),
                const SizedBox(height: 4),
                Text(spot.oneLiner, style: const TextStyle(color: AppColors.muted)),
                const SizedBox(height: 12),
                Row(
                  children: [
                    IconButton.outlined(tooltip: '이전', onPressed: () => c.step(-1), icon: const Icon(Icons.chevron_left)),
                    Expanded(
                      child: Text(
                        '${c.index.clamp(0, total - 1) + 1} / $total',
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                    IconButton.outlined(tooltip: '다음', onPressed: () => c.step(1), icon: const Icon(Icons.chevron_right)),
                  ],
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    OutlinedButton.icon(
                      onPressed: _togglePlay,
                      icon: Icon(_playing ? Icons.pause : Icons.play_arrow),
                      label: Text(_playing ? '자동 넘김 끄기' : '자동 넘김 켜기'),
                    ),
                    FilledButton(onPressed: () => _openDetail(spot), child: const Text('자세히')),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _map(CoastController c) {
    return SizedBox(
      height: 260,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AppRadius.card),
        child: SpotMap(spots: [for (final i in c.visible) i.spot], onOpen: _openDetail),
      ),
    );
  }

  Widget _list(CoastController c) {
    final items = c.visible;
    return Column(
      children: [
        for (var i = 0; i < items.length; i++)
          ListTile(
            selected: i == c.index,
            selectedColor: AppColors.primary,
            leading: Text('${i + 1}', style: const TextStyle(fontWeight: FontWeight.w700)),
            title: Text(items[i].spot.title),
            subtitle: Text(items[i].kind),
            onTap: () => c.select(i),
          ),
      ],
    );
  }
}
