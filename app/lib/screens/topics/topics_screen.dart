import 'package:flutter/material.dart';

import '../../app_scope.dart';
import '../../controllers/topics_controllers.dart';
import '../../models/topic.dart';
import '../../theme.dart';
import '../../widgets/state_views.dart';
import 'coast_screen.dart';
import 'global_screen.dart';
import 'local_screen.dart';

/// "기업 주제" 탭의 첫 화면: 기업이 낸 질문 세 가지와, 그것을 푼 샘플 기능으로 가는 카드.
class TopicsScreen extends StatefulWidget {
  const TopicsScreen({super.key});

  @override
  State<TopicsScreen> createState() => _TopicsScreenState();
}

class _TopicsScreenState extends State<TopicsScreen> {
  late final TopicsController _controller;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // AppScope 는 initState 에서 못 꺼내므로, 처음 한 번만 여기서 불러옵니다.
    if (_started) return;
    _started = true;
    _controller = TopicsController(api: AppScope.of(context).api)..load();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  /// 주제 id 마다 열 화면이 다릅니다. 모르는 id 는 열지 않습니다.
  void _open(Topic topic) {
    final Widget? page = switch (topic.id) {
      'coast' => CoastScreen(topic: topic),
      'global' => GlobalScreen(topic: topic),
      'local' => LocalScreen(topic: topic),
      _ => null,
    };
    if (page == null) return;
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => page));
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: ListenableBuilder(
        listenable: _controller,
        builder: (context, _) {
          final c = _controller;
          if (c.loading) return const LoadingView();
          if (c.error != null) return ErrorView(message: c.error!, onRetry: c.load);
          final topics = c.data ?? const <Topic>[];
          if (topics.isEmpty) return const EmptyView(message: '아직 올라온 기업 주제가 없어요.', icon: Icons.business_outlined);
          return RefreshIndicator(
            onRefresh: c.load,
            child: CenteredBody(
              maxWidth: 720,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 24, 16, 24),
                children: [
                  Text('기업 주제', style: Theme.of(context).textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  const Text('기업이 낸 질문을 우리 데이터로 풀어 본 샘플이에요.', style: TextStyle(color: AppColors.muted)),
                  const SizedBox(height: 16),
                  for (final t in topics) ...[
                    _TopicCard(topic: t, onTap: () => _open(t)),
                    const SizedBox(height: 12),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _TopicCard extends StatelessWidget {
  const _TopicCard({required this.topic, required this.onTap});
  final Topic topic;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Card(
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 4,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(topic.company, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary)),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.secondary.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(AppRadius.pill),
                    ),
                    child: Text(topic.field, style: const TextStyle(fontSize: 12, color: AppColors.secondary)),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(topic.question, style: const TextStyle(color: AppColors.muted)),
              const SizedBox(height: 10),
              Text(topic.title, style: text.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text(topic.summary),
            ],
          ),
        ),
      ),
    );
  }
}
