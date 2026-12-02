// 한글 검색 도우미 (순수 함수 — test/hangul_test.dart). 웹 web/src/lib/hangul.ts 와 같은 규칙입니다.
//  - "ㅅㅂ" 처럼 초성만 넣어도 "새별오름" 이 맞게
//  - "새벼" 처럼 마지막 글자를 아직 쓰는 중이어도 "새별" 이 맞게
//  - 맞은 글자의 자리를 돌려줘서 화면이 그 글자만 주황색으로 칠할 수 있게

const _cho = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const _first = 0xAC00; // 가
const _last = 0xD7A3; // 힣

({int cho, int jung, int jong})? _split(String ch) {
  final code = ch.codeUnitAt(0);
  if (code < _first || code > _last) return null;
  final n = code - _first;
  return (cho: n ~/ 588, jung: (n % 588) ~/ 28, jong: n % 28);
}

/// 글자들의 초성만: "새별오름" → "ㅅㅂㅇㄹ"
String chosung(String text) =>
    text.split('').map((ch) {
      final p = _split(ch);
      return p == null ? ch : _cho[p.cho];
    }).join();

bool _charMatches(String q, String n, bool isLast) {
  if (q == n) return true;
  final cho = _cho.indexOf(q);
  if (cho >= 0) return _split(n)?.cho == cho; // 초성만: "ㅅ" ↔ "새"
  if (!isLast) return false;
  // 마지막 글자를 쓰는 중: 받침 없는 "벼" ↔ "별"
  final qp = _split(q), np = _split(n);
  return qp != null && np != null && qp.jong == 0 && qp.cho == np.cho && qp.jung == np.jung;
}

/// 이름에서 검색어가 맞는 첫 자리 (시작, 끝). 없으면 null.
(int, int)? findMatch(String name, String query) {
  final n = name.split('');
  final q = query.trim().split('').where((c) => c.isNotEmpty).toList();
  if (q.isEmpty || q.length > n.length) return null;
  for (var start = 0; start + q.length <= n.length; start++) {
    var ok = true;
    for (var i = 0; i < q.length; i++) {
      if (!_charMatches(q[i], n[start + i], i == q.length - 1)) {
        ok = false;
        break;
      }
    }
    if (ok) return (start, start + q.length);
  }
  return null;
}

typedef Suggestion = ({String name, (int, int) match});

/// 이름 목록에서 맞는 것을 limit 개까지: 앞에서 맞는 이름 → 짧은 이름 → 가나다 순. 같은 이름은 한 번만.
List<Suggestion> suggest(List<String> names, String query, {int limit = 5}) {
  final seen = <String>{};
  final found = <Suggestion>[];
  for (final name in names) {
    if (!seen.add(name)) continue;
    final m = findMatch(name, query);
    if (m != null) found.add((name: name, match: m));
  }
  found.sort((a, b) {
    final byPos = a.match.$1.compareTo(b.match.$1);
    if (byPos != 0) return byPos;
    final byLen = a.name.length.compareTo(b.name.length);
    return byLen != 0 ? byLen : a.name.compareTo(b.name);
  });
  return found.take(limit).toList();
}

/// 이름을 [앞, 맞은 글자, 뒤] 세 조각으로
(String, String, String) splitByMatch(String name, (int, int) match) =>
    (name.substring(0, match.$1), name.substring(match.$1, match.$2), name.substring(match.$2));
