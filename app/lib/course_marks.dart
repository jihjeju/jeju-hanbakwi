// 내 코스 표시: 즐겨찾기(♥)와 완주한 코스(✓). 이 휴대폰에만 저장합니다(로그인 없음). (웹 lib/courseMarks.ts 와 같은 규칙)
// 계산은 순수 함수로, 저장은 CourseMarksStore 가 맡습니다(테스트에서는 MemoryCourseMarksStore 를 넣음).
import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import 'brand.dart';
import 'format.dart';
import 'models/course.dart';

typedef Marks = ({List<int> fav, List<int> ran});

const Marks emptyMarks = (fav: <int>[], ran: <int>[]);

/// 내 코스 목록은 처음에 이만큼만 (길어지면 배지·도장이 한참 아래로 밀려서). 웹 lib/courseMarks.ts 와 같은 값
const int listPreview = 5;

/// 목록 앞쪽 [limit]개만, 펼쳤으면 전부. hidden = 접혀 있는 개수(펼쳤으면 0)
({List<T> shown, int hidden}) previewList<T>(List<T> items, bool open, {int limit = listPreview}) {
  if (open || items.length <= limit) return (shown: items, hidden: 0);
  return (shown: items.sublist(0, limit), hidden: items.length - limit);
}

/// 목록에 있으면 빼고, 없으면 맨 앞에 넣기
List<int> toggleId(List<int> list, int id) => list.contains(id) ? list.where((x) => x != id).toList() : [id, ...list];

/// 이 코스를 완주했나 — 상세의 ✓ 버튼과 첫 화면 지도의 왕관이 같은 답을 쓰도록 한 곳에 (웹 hasRun 과 같음)
bool hasRun(Marks m, int id) => m.ran.contains(id);

/// 저장해 둔 글(JSON)을 표시로 — 깨졌거나 이상한 값이면 빈 표시
Marks parseMarks(String? raw) {
  if (raw == null || raw.isEmpty) return emptyMarks;
  try {
    final v = jsonDecode(raw);
    if (v is! Map) return emptyMarks;
    List<int> ids(Object? x) => x is List ? x.whereType<int>().where((n) => n > 0).toSet().take(200).toList() : <int>[];
    return (fav: ids(v['fav']), ran: ids(v['ran']));
  } on FormatException {
    return emptyMarks;
  }
}

String encodeMarks(Marks m) => jsonEncode({'fav': m.fav, 'ran': m.ran});

/// 공유할 글: 카카오톡 등 휴대폰 공유창에 넘김 (코스 이름 · 거리 · 시간 · 난이도 + 웹 상세 주소)
({String subject, String text}) shareText(CourseSummary c, String webUrl) {
  var base = webUrl.trim();
  while (base.endsWith('/')) {
    base = base.substring(0, base.length - 1);
  }
  return (
    subject: '${c.name} | 제주오름',
    text: '${c.name} · ${formatDistance(c.distanceM)} · ${formatMinutes(c.minutes)} · ${c.difficulty}\n$base/courses/${c.id}',
  );
}

/// 서비스 자체를 알릴 글 (프로필 메뉴의 "친구에게 알려 주기", 웹 siteShareData 와 같음)
({String subject, String text}) siteShareText(String webUrl) {
  var base = webUrl.trim();
  while (base.endsWith('/')) {
    base = base.substring(0, base.length - 1);
  }
  return (subject: Brand.name, text: '${Brand.name} · ${Brand.tagline}\n$base/');
}

/// 즐겨찾기·완주한 코스를 저장하는 곳
abstract class CourseMarksStore {
  Future<Marks> load();
  Future<void> save(Marks marks);
}

/// 휴대폰에 저장 (앱을 껐다 켜도 남음). 저장이 안 되면 조용히 넘어갑니다.
class PrefsCourseMarksStore implements CourseMarksStore {
  static const _key = 'course_marks';

  @override
  Future<Marks> load() async {
    try {
      return parseMarks((await SharedPreferences.getInstance()).getString(_key));
    } catch (_) {
      return emptyMarks;
    }
  }

  @override
  Future<void> save(Marks marks) async {
    try {
      await (await SharedPreferences.getInstance()).setString(_key, encodeMarks(marks));
    } catch (_) {
      // 저장 실패해도 화면의 표시는 그대로 씀
    }
  }
}

/// 메모리에만 (테스트용)
class MemoryCourseMarksStore implements CourseMarksStore {
  MemoryCourseMarksStore([this.saved = emptyMarks]);
  Marks saved;

  @override
  Future<Marks> load() async => saved;

  @override
  Future<void> save(Marks marks) async => saved = marks;
}
