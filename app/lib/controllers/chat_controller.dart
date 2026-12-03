import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/chat.dart';
import 'safe_notifier.dart';

/// 화면의 대화 한 줄: 내 질문 · 코치 답(서버 답이 붙음) · 오류(다시 보낼 질문을 기억)
class ChatLine {
  final String role; // user · bot · error
  final String text;
  final ChatReply? reply; // bot 일 때
  final String? retry; // error 일 때 다시 보낼 질문

  const ChatLine.user(this.text) : role = 'user', reply = null, retry = null;
  ChatLine.bot(ChatReply this.reply) : role = 'bot', text = reply.answer, retry = null;
  const ChatLine.error(this.text, String this.retry) : role = 'error', reply = null;
}

/// 코치 탭의 상태 (웹 hooks/useChat.ts 와 같음). 대화는 앱 안에만 있고 서버에 저장하지 않습니다.
class ChatController extends ChangeNotifier with SafeNotifier {
  ChatController({required this.api});

  final ApiClient api;

  static const historyTurns = 6; // 서버에 보내는 앞선 대화 수 (서버도 최근 6개만 씀)
  static const maxLength = 300; // 질문 글자 수 한도 (서버와 같음)

  final List<ChatLine> lines = [];
  bool loading = false;

  /// 서버에 보낼 앞선 대화: 오류 줄은 빼고 최근 6개만
  static List<ChatTurn> recentHistory(List<ChatLine> lines) {
    final talk = lines.where((l) => l.role != 'error').toList();
    final recent = talk.length > historyTurns ? talk.sublist(talk.length - historyTurns) : talk;
    return [for (final l in recent) ChatTurn(l.role, l.text.length > 600 ? l.text.substring(0, 600) : l.text)];
  }

  /// 질문 보내기. 앞선 오류 줄은 지웁니다. 빈 질문·보내는 중이면 무시.
  Future<void> send(String text) async {
    var message = text.trim();
    if (message.isEmpty || loading) return;
    if (message.length > maxLength) message = message.substring(0, maxLength);
    lines.removeWhere((l) => l.role == 'error');
    await _ask(message);
  }

  /// 오류 줄의 "다시 보내기": 실패한 질문 줄과 오류 줄을 빼고 같은 질문을 다시 보냄
  Future<void> retry(String message) async {
    if (loading) return;
    lines.removeWhere((l) => l.role == 'error');
    if (lines.isNotEmpty && lines.last.role == 'user' && lines.last.text == message) lines.removeLast();
    await _ask(message);
  }

  Future<void> _ask(String message) async {
    final history = recentHistory(lines);
    lines.add(ChatLine.user(message));
    loading = true;
    notifyListeners();
    try {
      final reply = await api.postChat(message: message, history: history);
      if (isDisposed) return;
      lines.add(ChatLine.bot(reply));
    } on ApiException catch (e) {
      if (isDisposed) return;
      lines.add(ChatLine.error(e.message, message));
    }
    loading = false;
    notifyListeners();
  }
}
