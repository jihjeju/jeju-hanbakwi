import 'package:flutter/material.dart';

import '../../app_scope.dart';
import '../../controllers/topics_controllers.dart';
import '../../models/topic.dart';
import '../../theme.dart';
import '../../widgets/state_views.dart';
import '../../topics.dart';
import 'brewery_map.dart';
import 'topic_brief.dart';

/// 탐라아라길 주제: 달별 제철 특산품 · 전통주 도감 · 양조장 지도.
class LocalScreen extends StatefulWidget {
  const LocalScreen({super.key, this.topic});

  /// 목록 화면이 이미 받아 둔 주제(조건 묶음용). 없으면 조건 묶음만 빠집니다.
  final Topic? topic;

  @override
  State<LocalScreen> createState() => _LocalScreenState();
}

class _LocalScreenState extends State<LocalScreen> {
  late final LocalController _controller;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _controller = LocalController(api: AppScope.of(context).api)..load();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('제주 술 · 특산품 도감')),
      body: SafeArea(
        child: CenteredBody(
          maxWidth: 720,
          child: ListenableBuilder(
            listenable: _controller,
            builder: (context, _) {
              final c = _controller;
              final g = c.data;
              if (g == null) {
                if (c.error != null) return ErrorView(message: c.error!, onRetry: c.load);
                return const LoadingView();
              }
              return ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  TopicBriefSection(topic: widget.topic),
                  // 자료가 샘플이라는 안내는 항상 맨 위에 둡니다(숨기지 않습니다).
                  _notice(g.notice),
                  const SizedBox(height: 16),
                  _monthChips(c),
                  if (c.loading) const Padding(padding: EdgeInsets.only(top: 8), child: LinearProgressIndicator()),
                  if (c.error != null) ErrorView(message: c.error!, onRetry: c.load) else ..._content(g, c),
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _notice(String notice) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppColors.primary.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(AppRadius.card),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(Icons.info_outline, size: 18, color: AppColors.primary),
            const SizedBox(width: 8),
            Expanded(child: Text(notice)),
          ],
        ),
      );

  Widget _monthChips(LocalController c) => Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (var m = 1; m <= 12; m++)
            ChoiceChip(label: Text('$m월'), selected: c.shownMonth == m, onSelected: (_) => c.setMonth(m)),
        ],
      );

  List<Widget> _content(LocalGuide g, LocalController c) {
    return [
      const SizedBox(height: 24),
      _company(g.company),
      const SizedBox(height: 24),
      _heading('알기 · 그 달의 꽃'),
      for (final f in g.flowers) _flowerCard(f),
      const SizedBox(height: 24),
      _heading('알기 · ${c.shownMonth ?? g.month}월 제철'),
      if (g.products.isEmpty)
        const Text('등록된 특산품이 없어요.', style: TextStyle(color: AppColors.muted))
      else
        for (final p in g.products) _productCard(p),
      const SizedBox(height: 24),
      _heading('찾기 · 전통주 도감'),
      for (final d in g.drinks) _drinkCard(d),
      const SizedBox(height: 24),
      _heading('경험하기 · 양조장'),
      if (g.breweries.isEmpty)
        const Text('등록된 양조장이 없어요.', style: TextStyle(color: AppColors.muted))
      else ...[
        SizedBox(
          height: 260,
          child: ClipRRect(borderRadius: BorderRadius.circular(AppRadius.card), child: BreweryMap(breweries: g.breweries)),
        ),
        const SizedBox(height: 8),
        for (final b in g.breweries) _breweryTile(b),
      ],
    ];
  }

  Widget _heading(String label) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Text(label, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
      );

  /// 주제를 낸 양조장 소개. 영상에 나온 것만 담겨 있고, 확인할 것은 confirm 이 알려 줍니다.
  Widget _company(LocalCompany co) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(co.name, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
            Text(co.where, style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 8),
            Text(co.nameStory),
            const SizedBox(height: 8),
            for (final h in co.history) Padding(padding: const EdgeInsets.only(bottom: 4), child: Text('• $h')),
            const SizedBox(height: 8),
            for (final g in co.lineup) ...[
              Text(g.group, style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Wrap(spacing: 6, runSpacing: 6, children: [for (final i in g.items) _Badge(i)]),
              const SizedBox(height: 8),
            ],
            Text('출처: ${co.source}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
            Text(co.confirm, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
          ],
        ),
      ),
    );
  }

  Widget _flowerCard(LocalFlower f) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      // 지금 피지 않는 꽃은 제철 특산품과 같은 방식으로 흐리게 합니다.
      child: Opacity(
        opacity: f.inBloom ? 1 : 0.5,
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(f.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                    const SizedBox(width: 8),
                    if (f.inBloom) const _Badge('지금 피는 꽃'),
                    const Spacer(),
                    Text(monthsText(f.months), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                  ],
                ),
                const SizedBox(height: 4),
                Text(f.story),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _productCard(LocalProduct p) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      // 제철이 아닌 것은 흐리게: 지금 먹을 수 있는 것이 먼저 눈에 띄게 합니다.
      child: Opacity(
        opacity: p.inSeason ? 1 : 0.5,
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(p.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                    const SizedBox(width: 8),
                    if (p.inSeason) const _Badge('제철'),
                    const Spacer(),
                    Text('${p.kind} · ${p.area}', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                  ],
                ),
                const SizedBox(height: 4),
                Text(p.note),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _drinkCard(LocalDrink d) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(d.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
              const SizedBox(height: 4),
              Text('${d.kind} · ${d.strength}', style: const TextStyle(color: AppColors.muted)),
              const SizedBox(height: 8),
              Text(d.story),
              const SizedBox(height: 8),
              Text('맛: ${d.taste}'),
              const SizedBox(height: 8),
              Wrap(spacing: 6, runSpacing: 6, children: [for (final f in d.pairing) _Badge(f)]),
            ],
          ),
        ),
      ),
    );
  }

  Widget _breweryTile(Brewery b) => ListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(b.name, style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text('${b.area} ${b.town} · ${b.drinks.join(', ')}\n${b.note}'),
        isThreeLine: true,
      );
}

/// 작은 알약 뱃지(제철 · 어울리는 음식).
class _Badge extends StatelessWidget {
  const _Badge(this.label);
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
      decoration: BoxDecoration(
        color: AppColors.secondary.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(AppRadius.pill),
      ),
      child: Text(label, style: const TextStyle(fontSize: 12, color: AppColors.secondary)),
    );
  }
}
