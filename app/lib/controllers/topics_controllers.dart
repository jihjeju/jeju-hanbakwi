import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/topic.dart';
import '../topics.dart';
import 'safe_notifier.dart';

/// "불러오기 → 로딩 · 오류 · 값" 한 벌을 가진 바탕 컨트롤러. 기업 주제 화면 네 개가 함께 씁니다.
abstract class _Loader<T> extends ChangeNotifier with SafeNotifier {
  bool loading = true;
  String? error;
  T? data;
  int _seq = 0; // 요청 번호. 말 · 달을 빠르게 바꿨을 때 늦게 온 옛 응답이 덮어쓰지 못하게 합니다.

  Future<T> fetch();

  /// 새 응답이 들어왔을 때 화면 상태를 맞추는 자리(예: 퀴즈 답 지우기).
  void onLoaded(T value) {}

  Future<void> load() async {
    final mine = ++_seq;
    loading = true;
    error = null;
    notifyListeners();
    try {
      final value = await fetch();
      if (isDisposed || mine != _seq) return;
      data = value;
      onLoaded(value);
    } on ApiException catch (e) {
      if (isDisposed || mine != _seq) return;
      error = e.message;
    }
    loading = false;
    notifyListeners();
  }
}

/// 기업 주제 목록(탭의 첫 화면).
class TopicsController extends _Loader<List<Topic>> {
  TopicsController({required this.api});
  final ApiClient api;

  @override
  Future<List<Topic>> fetch() => api.getTopics();
}

/// 트윈쉽스: 해안 한 바퀴. 지금 보는 곳 번호와 구간 · 종류 조건을 들고 있습니다.
class CoastController extends _Loader<CoastTour> {
  CoastController({required this.api});
  final ApiClient api;

  String? section; // null = 전체
  String? kind;
  int index = 0;

  @override
  Future<CoastTour> fetch() => api.getCoastTour();

  List<CoastSpot> get visible => filterCoast(data?.items ?? const [], section: section, kind: kind);

  /// 지금 보여 줄 곳. 하나도 없으면 null.
  CoastSpot? get current {
    final list = visible;
    return list.isEmpty ? null : list[index.clamp(0, list.length - 1)];
  }

  // 조건이 바뀌면 목록 길이가 달라지므로 처음 곳으로 돌아갑니다.
  void setSection(String? value) {
    section = value;
    index = 0;
    notifyListeners();
  }

  void setKind(String? value) {
    kind = value;
    index = 0;
    notifyListeners();
  }

  void step(int delta) {
    index = stepIndex(index, delta, visible.length);
    notifyListeners();
  }

  void select(int i) {
    index = i;
    notifyListeners();
  }
}

/// 함께공: 외국인용 소개 + 퀴즈. 말을 바꾸면 다시 불러오고 퀴즈 답은 지웁니다.
class GlobalController extends _Loader<GlobalGuide> {
  GlobalController({required this.api});
  final ApiClient api;

  String lang = 'en';
  final List<String> answers = []; // 질문 순서대로 고른 테마

  @override
  Future<GlobalGuide> fetch() => api.getGlobalGuide(lang: lang);

  @override
  void onLoaded(GlobalGuide value) => answers.clear();

  Future<void> setLang(String code) {
    if (code == lang && data != null) return Future.value();
    lang = code;
    return load();
  }

  /// 지금 풀어야 할 질문 번호. 다 풀었으면 질문 수와 같습니다.
  int get step => answers.length;

  bool get done => data != null && step >= data!.quiz.length;

  String? get resultTheme => done ? quizResult(answers) : null;

  void answer(String theme) {
    if (done) return;
    answers.add(theme);
    notifyListeners();
  }

  void retry() {
    answers.clear();
    notifyListeners();
  }
}

/// 탐라아라길: 달을 바꾸면 그 달 제철로 다시 불러옵니다.
class LocalController extends _Loader<LocalGuide> {
  LocalController({required this.api});
  final ApiClient api;

  int? month; // null 이면 서버가 정한 이번 달

  @override
  Future<LocalGuide> fetch() => api.getLocalGuide(month: month);

  /// 화면에 표시할 달: 고른 달, 없으면 서버가 준 달.
  int? get shownMonth => month ?? data?.month;

  Future<void> setMonth(int value) {
    month = value;
    return load();
  }
}
