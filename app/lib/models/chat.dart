// docs/api.md 의 "POST /chat"(러닝 코스 코치 챗봇) 모양을 옮긴 자료 클래스입니다.
import 'course.dart';

/// 앞선 대화 한 줄 (서버에 보냄). role: user · bot
class ChatTurn {
  final String role;
  final String text;
  const ChatTurn(this.role, this.text);

  Map<String, String> toJson() => {'role': role, 'text': text};
}

/// 서버가 질문에서 읽어 낸 조건. 모르는 칸은 '' 또는 null
class ChatConditions {
  final String band; // 0-3 · 3-5 · 5-10 · 10-
  final String difficulty;
  final String area; // 제주시 · 서귀포시 · 동부 · 서부
  final int? maxMinutes;
  final String keyword; // 오름 이름 일부

  const ChatConditions({this.band = '', this.difficulty = '', this.area = '', this.maxMinutes, this.keyword = ''});

  factory ChatConditions.fromJson(Map<String, dynamic> j) => ChatConditions(
    band: j['band'] as String? ?? '',
    difficulty: j['difficulty'] as String? ?? '',
    area: j['area'] as String? ?? '',
    maxMinutes: (j['max_minutes'] as num?)?.toInt(),
    keyword: j['keyword'] as String? ?? '',
  );

  static const _bandLabel = {'0-3': '3km 미만', '3-5': '3~5km', '5-10': '5~10km', '10-': '10km 이상'};

  /// 답 위에 보여 줄 칩 글 (웹 lib/chat.ts conditionLabels 와 같음)
  List<String> get labels => [
    keyword,
    area,
    difficulty,
    _bandLabel[band] ?? '',
    if (maxMinutes != null) '$maxMinutes분 안',
  ].where((s) => s.isNotEmpty).toList();
}

/// 추천 코스 하나 = 코스 요약 + 고른 이유
class ChatCourse {
  final CourseSummary course;
  final String reason;
  const ChatCourse(this.course, this.reason);
}

/// 이 기기의 남은 무료 횟수 (`GET /chat/usage`, `POST /chat` 의 usage). ai: 서버에 AI 키가 있으면 ai, 없으면 rule
class ChatUsage {
  final int freeTotal;
  final int freeLeft;
  final String ai;
  const ChatUsage({this.freeTotal = 3, this.freeLeft = 0, this.ai = 'ai'});

  factory ChatUsage.fromJson(Map<String, dynamic> j, {String ai = 'ai'}) => ChatUsage(
    freeTotal: (j['free_total'] as num?)?.toInt() ?? 3,
    freeLeft: (j['free_left'] as num?)?.toInt() ?? 0,
    ai: j['ai'] as String? ?? ai,
  );
}

class ChatReply {
  final String mode; // ai · rule(AI 를 못 써서 규칙으로 고른 대체 답)
  final String answer;
  final ChatConditions conditions;
  final List<ChatCourse> courses;
  final ChatUsage? usage; // 옛 서버는 없음
  final String notice; // 본인 키로 AI 를 못 불렀을 때 등 따로 알릴 글

  const ChatReply({required this.mode, required this.answer, required this.conditions, required this.courses, this.usage, this.notice = ''});

  bool get isRule => mode == 'rule';

  factory ChatReply.fromJson(Map<String, dynamic> j) => ChatReply(
    mode: j['mode'] as String? ?? 'rule',
    answer: j['answer'] as String? ?? '',
    conditions: ChatConditions.fromJson(j['conditions'] as Map<String, dynamic>? ?? const {}),
    courses: [
      for (final c in (j['courses'] as List? ?? const []))
        ChatCourse(CourseSummary.fromJson(c as Map<String, dynamic>), (c['reason'] as String?) ?? ''),
    ],
    usage: j['usage'] is Map<String, dynamic> ? ChatUsage.fromJson(j['usage'] as Map<String, dynamic>) : null,
    notice: j['notice'] as String? ?? '',
  );
}
