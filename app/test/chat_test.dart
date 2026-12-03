import 'dart:convert';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:jeju_hanbakwi/api/api_client.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/controllers/chat_controller.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/models/chat.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/screens/chat_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';

import 'support.dart';

/// 러닝 코스 코치 챗봇 — 자료 · 서버 주소 · 컨트롤러 · 화면 (서버 없이)
void main() {
  test('조건 칩 (웹 lib/chat.ts conditionLabels 와 같음)', () {
    const c = ChatConditions(band: '10-', difficulty: '어려움', area: '서귀포시', maxMinutes: 60, keyword: '고근산');
    expect(c.labels, ['고근산', '서귀포시', '어려움', '10km 이상', '60분 안']);
    expect(const ChatConditions().labels, isEmpty);
  });

  test('postChat: POST /chat 에 질문·앞선 대화를 JSON 으로 보내고 답을 읽음', () async {
    late http.Request sent;
    final api = ApiClient(
      baseUrl: 'http://x',
      client: MockClient((req) async {
        sent = req;
        final body = {
          'mode': 'ai',
          'answer': '추천해요',
          'conditions': {'band': '0-3', 'difficulty': '', 'area': '', 'max_minutes': null, 'keyword': ''},
          'courses': [courseJson(id: 7)..['reason'] = '짧아요'],
        };
        return http.Response.bytes(utf8.encode(jsonEncode(body)), 200);
      }),
    );
    final reply = await api.postChat(message: '짧게', history: const [ChatTurn('user', '안녕')]);
    expect(sent.method, 'POST');
    expect(sent.url.path, '/chat');
    expect(jsonDecode(sent.body), {
      'message': '짧게',
      'history': [
        {'role': 'user', 'text': '안녕'},
      ],
    });
    expect(reply.isRule, isFalse);
    expect(reply.conditions.labels, ['3km 미만']);
    expect(reply.courses.single.course.id, 7);
    expect(reply.courses.single.reason, '짧아요');
  });

  test('컨트롤러: 오류 줄은 빼고 최근 6개만 서버에 보냄', () async {
    final api = FakeApi();
    final c = ChatController(api: api);
    for (var i = 0; i < 4; i++) {
      await c.send('질문$i');
    }
    expect(c.lines.length, 8);
    await c.send('마지막');
    final history = api.chatCalls.last.history;
    expect(history.length, ChatController.historyTurns);
    expect(history.first.text, '질문1');
    expect(history.last.role, 'bot');
  });

  test('컨트롤러: 빈 질문은 무시, 실패하면 오류 줄 → 다시 보내기로 같은 질문', () async {
    final api = FakeApi(fail: true);
    final c = ChatController(api: api);
    await c.send('   ');
    expect(api.chatCalls, isEmpty);
    await c.send('쉬운 코스');
    expect(c.lines.map((l) => l.role), ['user', 'error']);
    expect(c.lines.last.text, contains('서버에 연결할 수 없어요'));
    api.fail = false;
    await c.retry('쉬운 코스');
    expect(c.lines.map((l) => l.role), ['user', 'bot']);
    expect(api.chatCalls.length, 2);
    expect(api.chatCalls.last.history, isEmpty); // 실패한 질문은 앞선 대화로 보내지 않음
  });

  Future<void> pumpScreen(WidgetTester tester, FakeApi api) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      AppScope(
        api: api,
        history: MemorySearchHistoryStore(),
        marks: CourseMarksController(store: MemoryCourseMarksStore()),
        profile: ProfileController(store: MemoryProfileStore()),
        child: MaterialApp(theme: buildTheme(), home: const ChatScreen()),
      ),
    );
    await tester.pump();
  }

  testWidgets('화면: 예시 질문 → 코치 답 · 간단 추천 · 조건 칩 · 코스 카드 · 이유', (tester) async {
    final api = FakeApi();
    await pumpScreen(tester, api);
    expect(find.text('이렇게 물어보세요'), findsOneWidget);
    await tester.tap(find.text('오늘 비 오는데 짧게 뛸 곳'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(api.chatCalls.single.message, '오늘 비 오는데 짧게 뛸 곳');
    expect(find.text('이렇게 물어보세요'), findsNothing);
    expect(find.textContaining('코스 2개를 골랐어요'), findsOneWidget);
    expect(find.text('간단 추천'), findsOneWidget);
    expect(find.text('60분 안'), findsOneWidget);
    expect(find.text('가삿기오름 둘레 코스'), findsOneWidget);
    expect(find.text('오등봉 둘레 코스'), findsOneWidget);
    expect(find.text('👉 오르막이 적어요'), findsOneWidget);
  });

  testWidgets('화면: 서버가 꺼져 있으면 오류와 다시 보내기', (tester) async {
    await pumpScreen(tester, FakeApi(fail: true));
    await tester.enterText(find.byType(TextField), '쉬운 코스');
    await tester.tap(find.byTooltip('보내기'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('답을 받지 못했어요'), findsOneWidget);
    expect(find.text('다시 보내기'), findsOneWidget);
  });
}
