import 'dart:convert';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:jeju_hanbakwi/api/api_client.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/brand.dart';
import 'package:jeju_hanbakwi/chat_access.dart';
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
    final reply = await api.postChat(message: '짧게', deviceId: 'dev-12345678', history: const [ChatTurn('user', '안녕')]);
    expect(sent.method, 'POST');
    expect(sent.url.path, '/chat');
    expect(sent.headers['X-Device-Id'], 'dev-12345678');
    expect(sent.headers.containsKey('X-Gemini-Key'), isFalse); // 본인 키가 없으면 헤더도 없음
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
    expect(reply.usage, isNull); // 옛 서버 답에는 usage 가 없음
  });

  test('postChat: 본인 키는 X-Gemini-Key 로, 답의 usage · notice 를 읽음 / 402 는 서버 글 그대로', () async {
    late http.Request sent;
    var status = 200;
    final api = ApiClient(
      baseUrl: 'http://x',
      client: MockClient((req) async {
        sent = req;
        if (status == 402) {
          return http.Response.bytes(utf8.encode(jsonEncode({'detail': '무료 3번을 다 썼어요.'})), 402);
        }
        final body = {
          'mode': 'rule',
          'answer': '간단 추천',
          'conditions': <String, dynamic>{},
          'courses': <dynamic>[],
          'usage': {'free_total': 3, 'free_left': 1, 'own_key': true},
          'notice': '입력한 키로 AI 를 부르지 못해 간단 추천으로 답했어요.',
        };
        return http.Response.bytes(utf8.encode(jsonEncode(body)), 200);
      }),
    );
    final reply = await api.postChat(message: '짧게', deviceId: 'dev-12345678', ownKey: 'AIzaTestKey123');
    expect(sent.headers['X-Gemini-Key'], 'AIzaTestKey123');
    expect(reply.usage!.freeLeft, 1);
    expect(reply.notice, contains('키로 AI 를 부르지 못해'));
    status = 402;
    await expectLater(
      api.postChat(message: '짧게', deviceId: 'dev-12345678'),
      throwsA(isA<ApiException>().having((e) => e.statusCode, 'status', 402).having((e) => e.message, 'message', '무료 3번을 다 썼어요.')),
    );
  });

  test('getChatUsage: GET /chat/usage 에 기기 번호, 실패하면 null', () async {
    late http.Request sent;
    var ok = true;
    final api = ApiClient(
      baseUrl: 'http://x',
      client: MockClient((req) async {
        sent = req;
        if (!ok) return http.Response('', 500);
        return http.Response(jsonEncode({'free_total': 3, 'free_left': 2, 'ai': 'ai'}), 200);
      }),
    );
    final u = await api.getChatUsage('dev-12345678');
    expect(sent.url.path, '/chat/usage');
    expect(sent.headers['X-Device-Id'], 'dev-12345678');
    expect((u!.freeLeft, u.freeTotal, u.ai), (2, 3, 'ai'));
    ok = false;
    expect(await api.getChatUsage('dev-12345678'), isNull);
  });

  test('기기 번호·키 모양 · 키 가리기 · 횟수 글 (웹 lib/chat.ts 와 같음)', () {
    expect(isDeviceId(newDeviceId()), isTrue);
    expect(newDeviceId().length, 32);
    expect(isDeviceId('짧음'), isFalse);
    expect(isDeviceId(null), isFalse);
    expect(isGeminiKey('  AIzaSyTest_123-abc  '), isTrue);
    expect(isGeminiKey('짧아'), isFalse);
    expect(isGeminiKey('키 에 빈칸 있음 1234'), isFalse);
    expect(maskKey('AIzaSyABCDEFGH1234'), 'AIza••••1234');
    expect(maskKey('short'), '••••');
    expect(usageText(null, false), '');
    expect(usageText(const ChatUsage(freeLeft: 2), false), '무료 2번 남음 (기기마다 3번)');
    expect(usageText(const ChatUsage(freeLeft: 0), false), contains('본인 Gemini 키'));
    expect(usageText(const ChatUsage(freeLeft: 0, ai: 'rule'), false), ''); // 서버에 AI 가 없으면 횟수를 안 보임
    expect(usageText(const ChatUsage(freeLeft: 0), true), '내 Gemini 키로 물어봐요');
  });

  test('컨트롤러: 기기 번호·본인 키를 실어 보내고, 답의 남은 횟수로 갱신 · 402 면 키 칸을 엶', () async {
    final api = FakeApi()
      ..chatUsage = const ChatUsage(freeLeft: 1)
      ..chatUsageInReply = {'free_total': 3, 'free_left': 0, 'own_key': false};
    final store = MemoryChatAccessStore(device: 'device-abc-123');
    final c = ChatController(api: api, access: store);
    await c.load();
    expect(c.statusText, '무료 1번 남음 (기기마다 3번)');
    expect(c.needKey, isFalse);
    await c.send('짧게');
    expect(api.chatCalls.single.deviceId, 'device-abc-123');
    expect(api.chatCalls.single.ownKey, '');
    expect(c.usage!.freeLeft, 0);
    expect(c.needKey, isTrue); // 무료를 다 썼고 키가 없음

    await c.saveKey('  AIzaSyTest_123  ');
    expect(store.key, 'AIzaSyTest_123');
    expect(c.needKey, isFalse);
    expect(c.statusText, '내 Gemini 키로 물어봐요');
    await c.send('또');
    expect(api.chatCalls.last.ownKey, 'AIzaSyTest_123');

    await c.saveKey('');
    expect(c.ownKey, '');
    api.chatStatus = 402;
    await c.send('한 번 더');
    expect(c.lines.last.role, 'error');
    expect(c.lines.last.text, contains('무료 3번을 다 썼어요'));
    expect(c.needKey, isTrue);
  });

  test('컨트롤러: 서버에 못 닿으면 횟수 줄을 숨김 (화면은 그대로)', () async {
    final c = ChatController(api: FakeApi(fail: true), access: MemoryChatAccessStore());
    await c.load();
    expect(c.usage, isNull);
    expect(c.statusText, '');
    expect(c.needKey, isFalse);
  });

  test('컨트롤러: 오류 줄은 빼고 최근 6개만 서버에 보냄', () async {
    final api = FakeApi();
    final c = ChatController(api: api, access: MemoryChatAccessStore());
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
    final c = ChatController(api: api, access: MemoryChatAccessStore());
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

  Future<void> pumpScreen(WidgetTester tester, FakeApi api, {ChatAccessStore? access}) async {
    tester.view.physicalSize = const Size(1800, 6500);
    tester.view.devicePixelRatio = 2.6;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      AppScope(
        api: api,
        history: MemorySearchHistoryStore(),
        marks: CourseMarksController(store: MemoryCourseMarksStore()),
        profile: ProfileController(store: MemoryProfileStore()),
        auth: AuthService.disabled(),
        child: MaterialApp(theme: buildTheme(), home: ChatScreen(access: access ?? MemoryChatAccessStore())),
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

  testWidgets('화면: 무료가 남아 있으면 "고급" 글도 가리고 열쇠 단추만, 누르면 접힌 "고급" 줄이 나오고 한 번 더 누르면 가림', (tester) async {
    final api = FakeApi()..chatUsage = const ChatUsage(freeLeft: 3);
    await pumpScreen(tester, api, access: MemoryChatAccessStore());
    await tester.pump();
    expect(find.text(Coach.keyAdvanced), findsNothing);
    expect(find.byTooltip(Coach.keyButton), findsOneWidget);
    await tester.tap(find.byTooltip(Coach.keyButton));
    await tester.pump();
    expect(find.text(Coach.keyAdvanced), findsOneWidget);
    expect(find.text('내 Gemini 키 넣기'), findsNothing);
    expect(find.text(Coach.keyHelp), findsNothing); // 줄은 아직 접혀 있음
    // 열쇠를 한 번 더 누르면 다시 가림
    await tester.tap(find.byTooltip(Coach.keyHide));
    await tester.pump();
    expect(find.text(Coach.keyAdvanced), findsNothing);
    expect(find.byTooltip(Coach.keyButton), findsOneWidget);
  });

  testWidgets('화면: 남은 무료 횟수 → 다 쓰면 키 칸이 열림 → 키 저장(가려 보임) → 키 지우기', (tester) async {
    final api = FakeApi()..chatUsage = const ChatUsage(freeLeft: 0);
    final store = MemoryChatAccessStore();
    await pumpScreen(tester, api, access: store);
    await tester.pump();
    expect(find.text('무료를 다 썼어요 — 본인 Gemini 키를 넣어 주세요'), findsOneWidget);
    expect(find.text('내 Gemini 키 넣기'), findsOneWidget);
    expect(find.text(Coach.keyHelp), findsOneWidget); // 열려 있음

    await tester.enterText(find.widgetWithText(TextField, 'Gemini 키'), '키 아님');
    await tester.pump();
    expect(find.text('키 모양이 아니에요. 다시 확인해 주세요.'), findsOneWidget);
    await tester.enterText(find.widgetWithText(TextField, 'Gemini 키'), 'AIzaSyABCDEFGH1234');
    await tester.pump();
    await tester.tap(find.text('저장'));
    await tester.pump();
    expect(store.key, 'AIzaSyABCDEFGH1234');
    expect(find.text('내 Gemini 키 쓰는 중 (AIza••••1234)'), findsOneWidget);
    expect(find.text('내 Gemini 키로 물어봐요'), findsOneWidget);

    await tester.tap(find.text('내 Gemini 키 쓰는 중 (AIza••••1234)'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('키 지우기'));
    await tester.pumpAndSettle();
    expect(store.key, '');
    expect(find.text('내 Gemini 키 넣기'), findsOneWidget);
  });
}
