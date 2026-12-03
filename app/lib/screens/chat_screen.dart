// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../brand.dart';
import '../controllers/chat_controller.dart';
import '../theme.dart';
import '../widgets/course_card.dart';
import '../widgets/profile_widgets.dart';
import 'course_detail_screen.dart';

/// 코치 탭 (웹 /chat 과 같은 내용): 예시 질문(빈 상태) · 대화 · 고르는 중 · 오류(다시 보내기) · 질문 칸.
/// 코치 답 아래에는 추천 코스 카드(누르면 코스 상세)와 고른 이유를 붙입니다.
class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  ChatController? _c;
  final _input = TextEditingController();
  final _scroll = ScrollController();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _c ??= ChatController(api: AppScope.of(context).api)..addListener(_toBottom);
  }

  @override
  void dispose() {
    _c?.dispose();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  /// 새 줄이 붙으면 맨 아래로 (그린 다음에야 길이를 알 수 있어 다음 프레임에)
  void _toBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) _scroll.jumpTo(_scroll.position.maxScrollExtent);
    });
  }

  void _submit(String text) {
    if (text.trim().isEmpty || _c!.loading) return;
    _c!.send(text);
    _input.clear();
  }

  void _open(int id) =>
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => CourseDetailScreen(courseId: id)));

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    return Scaffold(
      appBar: AppBar(title: const Text(Coach.title), actions: const [ProfileButton()]),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: c,
          builder: (context, _) => Column(
            children: [
              Expanded(
                child: ListView(
                  controller: _scroll,
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                  children: [
                    const Text(Coach.intro, style: TextStyle(fontSize: 13, color: AppColors.muted)),
                    const SizedBox(height: 12),
                    if (c.lines.isEmpty) _examples(),
                    for (final line in c.lines) Padding(padding: const EdgeInsets.only(bottom: 12), child: _line(line)),
                    if (c.loading)
                      const Row(
                        children: [
                          SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
                          SizedBox(width: 8),
                          Text('코치가 코스를 고르는 중이에요...', style: TextStyle(color: AppColors.muted)),
                        ],
                      ),
                  ],
                ),
              ),
              _inputBar(c),
            ],
          ),
        ),
      ),
    );
  }

  Widget _examples() => Card(
    child: Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('이렇게 물어보세요', style: TextStyle(fontSize: 13, color: AppColors.muted)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [for (final q in Coach.examples) ActionChip(label: Text(q), onPressed: () => _submit(q))],
          ),
        ],
      ),
    ),
  );

  Widget _line(ChatLine line) {
    switch (line.role) {
      case 'user':
        return Align(
          alignment: Alignment.centerRight,
          child: Container(
            constraints: const BoxConstraints(maxWidth: 320),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(color: AppColors.primary, borderRadius: BorderRadius.circular(AppRadius.card)),
            child: Text(line.text, style: const TextStyle(color: Colors.white)),
          ),
        );
      case 'error':
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.cloud_off, size: 18, color: AppColors.muted),
                    SizedBox(width: 6),
                    Text('답을 받지 못했어요', style: TextStyle(fontWeight: FontWeight.w700)),
                  ],
                ),
                const SizedBox(height: 4),
                Text(line.text, style: const TextStyle(fontSize: 13, color: AppColors.muted)),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: _c!.loading ? null : () => _c!.retry(line.retry!),
                  icon: const Icon(Icons.refresh, size: 18),
                  label: const Text('다시 보내기'),
                ),
              ],
            ),
          ),
        );
      default:
        return _answer(line);
    }
  }

  Widget _tag(String text, Color bg, Color fg) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
    decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(AppRadius.pill)),
    child: Text(text, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: fg)),
  );

  Widget _answer(ChatLine line) {
    final reply = line.reply!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    const Icon(Icons.smart_toy_outlined, size: 18, color: AppColors.primary),
                    const Text('코치', style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.primary)),
                    if (reply.isRule)
                      Tooltip(message: Coach.ruleHelp, child: _tag(Coach.ruleBadge, AppColors.sand, AppColors.muted)),
                    for (final l in reply.conditions.labels) _tag(l, AppColors.primarySoft, AppColors.primary),
                  ],
                ),
                const SizedBox(height: 8),
                Text(line.text, style: const TextStyle(height: 1.5)),
              ],
            ),
          ),
        ),
        for (final pick in reply.courses) ...[
          const SizedBox(height: 4),
          CourseCard(course: pick.course, onTap: () => _open(pick.course.id)),
          if (pick.reason.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 0, 8, 4),
              child: Text('👉 ${pick.reason}', style: const TextStyle(fontSize: 13, color: AppColors.muted)),
            ),
        ],
      ],
    );
  }

  Widget _inputBar(ChatController c) => Container(
    padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
    decoration: const BoxDecoration(color: AppColors.surface, border: Border(top: BorderSide(color: AppColors.line))),
    child: Row(
      children: [
        Expanded(
          child: TextField(
            controller: _input,
            maxLength: ChatController.maxLength,
            textInputAction: TextInputAction.send,
            onSubmitted: _submit,
            decoration: const InputDecoration(hintText: Coach.placeholder, counterText: '', isDense: true),
          ),
        ),
        const SizedBox(width: 8),
        IconButton.filled(
          tooltip: '보내기',
          onPressed: c.loading ? null : () => _submit(_input.text),
          icon: const Icon(Icons.send),
        ),
      ],
    ),
  );
}
