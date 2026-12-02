// 최근 검색어: 새로 찾은 말을 맨 앞에, 같은 말은 한 번만, 최대 historyMax 개. (웹 lib/searchHistory.ts 와 같은 규칙)
// 계산은 순수 함수로, 저장은 SearchHistoryStore 가 맡습니다(테스트에서는 MemorySearchHistoryStore 를 넣음).
import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import 'format.dart' show cleanSearch;

const historyMax = 5;

/// 검색어 하나를 기록에 더함 (빈 글은 무시, 이미 있으면 맨 앞으로 옮김)
List<String> addSearch(List<String> history, String text) {
  final q = cleanSearch(text);
  if (q.isEmpty) return history;
  return [q, ...history.where((h) => h != q)].take(historyMax).toList();
}

/// 기록에서 하나 지우기
List<String> removeSearch(List<String> history, String text) => history.where((h) => h != text).toList();

/// 저장해 둔 글(JSON)을 기록으로 — 깨졌거나 이상한 값이면 빈 기록
List<String> parseHistory(String? raw) {
  if (raw == null || raw.isEmpty) return [];
  try {
    final value = jsonDecode(raw);
    if (value is! List) return [];
    return value.whereType<String>().map(cleanSearch).where((q) => q.isNotEmpty).take(historyMax).toList();
  } on FormatException {
    return [];
  }
}

/// 최근 검색어를 저장하는 곳
abstract class SearchHistoryStore {
  Future<List<String>> load();
  Future<void> save(List<String> history);
}

/// 휴대폰에 저장 (앱을 껐다 켜도 남음). 저장이 안 되면 조용히 넘어갑니다(검색은 그대로 됨).
class PrefsSearchHistoryStore implements SearchHistoryStore {
  static const _key = 'search_history';

  @override
  Future<List<String>> load() async {
    try {
      return parseHistory((await SharedPreferences.getInstance()).getString(_key));
    } catch (_) {
      return [];
    }
  }

  @override
  Future<void> save(List<String> history) async {
    try {
      await (await SharedPreferences.getInstance()).setString(_key, jsonEncode(history));
    } catch (_) {
      // 저장 실패해도 화면의 기록은 그대로 씀
    }
  }
}

/// 메모리에만 (테스트용, 앱을 끄면 사라짐)
class MemorySearchHistoryStore implements SearchHistoryStore {
  MemorySearchHistoryStore([List<String> initial = const []]) : saved = [...initial];
  List<String> saved;

  @override
  Future<List<String>> load() async => [...saved];

  @override
  Future<void> save(List<String> history) async => saved = [...history];
}
