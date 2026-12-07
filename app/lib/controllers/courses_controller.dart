import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../format.dart';
import '../locate.dart';
import '../models/course.dart';
import '../search_history.dart';
import 'safe_notifier.dart';

/// 코스 찾기 화면의 상태: 거리 칩 · 난이도 · 정렬 · 검색어 · "더 보기"(cursor) · 지도에서 고른 코스 · 목록.
/// 웹의 첫 화면(app/page.tsx + useCourseFilters)과 같은 규칙입니다. 위젯을 쓰지 않아 화면 없이 테스트합니다.
class CoursesController extends ChangeNotifier with SafeNotifier {
  CoursesController({required this.api, SearchHistoryStore? history, List<int> fav = const [], this.locate})
    : history = history ?? MemorySearchHistoryStore(),
      fav = List.unmodifiable(fav);

  final ApiClient api;

  /// 휴대폰 위치 읽기 (없으면 늘 제주시청 기준 — 테스트·위치 없는 기기)
  final LocateFn? locate;

  /// 최근 검색어를 저장하는 곳 (앱은 휴대폰에, 테스트는 메모리에)
  final SearchHistoryStore history;

  // ---- 조건 ----
  String band = '';
  String difficulty = '';
  String sort = 'near';
  String q = '';

  /// 한 번에 받는 개수(처음 · "더 보기" 모두). 더 받을 때는 개수를 늘리지 않고 [nextCursor] 로 이어 받습니다.
  final int size = listSize;

  /// 즐겨찾기(♥)한 코스 번호. 서버에 `fav=` 로 넘기면 고른 정렬을 지킨 채 맨 위에 둡니다.
  List<int> fav;

  /// 지도에서 고른 코스. 있으면 목록 = 고른 코스 + 전체 코스 중 그 출발점에서 가까운 10개(조건과 상관없이)
  CourseSummary? picked;

  /// 거리를 잴 기준 위치 — 처음엔 제주시청, 지도 ◎ 로 내 위치를 켜면 내 위치(못 찾았거나 제주도 밖이면 그대로 제주시청).
  ({double lat, double lng, String label}) base = defaultPosition;
  double get lat => base.lat;
  double get lng => base.lng;

  /// 지금 기준이 내 위치인지
  bool get usingMyPosition => !identical(base, defaultPosition);

  /// 찾고 있는 중이면 그 일 (앱을 열 때 찾는 중에 위치 버튼을 누르면 새로 찾지 않고 같은 답을 기다림)
  Future<Position?>? _locating;

  /// 내 위치를 못 쓴 까닭 (지도 위치 버튼을 눌렀을 때 알림으로 보여 줌). 내 위치를 쓰면 null
  String? locateNote;

  /// 목록 위 "거리는 … 기준" 한 줄
  String get baseText => usingMyPosition
      ? '거리는 내 위치 기준이에요.'
      : locateNote == null
      ? '거리는 ${defaultPosition.label} 기준이에요. 지도의 ◎ 를 누르면 내 위치 기준으로 바뀌어요.'
      : '내 위치를 쓸 수 없어 거리는 ${defaultPosition.label} 기준이에요.';

  // ---- 결과 ----
  List<CourseSummary> items = [];
  int total = 0;
  String source = '';
  bool loading = true;
  bool loadingMore = false;
  String? error;

  /// 다음 묶음 자리(서버가 준 값 그대로, 뜻은 풀지 않음). null 이면 끝 → "더 보기" 숨김
  String? nextCursor;

  /// "더 보기"에 실패했을 때의 안내(받아 둔 목록은 그대로 두고 버튼 위에 보여 줌)
  String? moreError;

  /// 검색 칸 추천용 오름 이름(코스가 지나는 오름). 못 받아도 검색은 됩니다.
  List<String> oreumNames = [];

  /// 최근 검색어 (새것이 앞, 최대 5개) — 검색 칸 아래에 보여 주고 하나씩·전체 지울 수 있음
  List<String> searches = [];

  /// 요청 순번 — 늦게 도착한 옛 응답을 버리는 데 씁니다.
  int _requestId = 0;

  /// 지도를 새 목록에 맞춰 다시 잡으라는 신호. 거리·난이도·정렬·검색을 바꿔 새 목록이 왔을 때만 1 늘어납니다.
  /// ("더 보기"나 지도에서 코스를 고를 때는 그대로 → 보던 확대 정도 유지)
  int mapFitVersion = 0;

  bool get canMore => picked == null && nextCursor != null;

  /// 내 위치 기준인데 가장 가까운 코스도 [nearLimitM] 넘게 멀면 그 코스 (목록 위 "근처에 코스가 없어요" + 길 안내). 아니면 null
  CourseSummary? get nearestFar => usingMyPosition && picked == null ? nearestIfFar(items, (c) => c.awayM) : null;

  /// 화면이 처음 열릴 때 한 번
  /// 처음에는 제주시청 기준. 내 위치는 사용자가 지도의 ◎ 버튼으로 켤 때만 씁니다(웹의 "내 위치" 버튼과 같음).
  Future<void> start() async {
    await Future.wait([_loadNames(), _loadSearches(), reload()]);
  }

  /// 내 위치를 찾아 기준으로 삼고, 처음 화면과 같은 모양(가까운 순 10개)으로 목록을 다시 받음.
  /// 찾은 위치(약 10m 단위)를 돌려주고, 못 찾으면 null. 지도 ◎ 버튼이 부름.
  /// 검색어·고른 코스·"더 보기"는 처음으로 돌리고(검색 결과 안에서만 가까운 순이면 "내 근처 코스"가 안 보여서),
  /// 거리·난이도 칩은 그대로 둡니다. 지도는 내 위치 + 새 번호들이 다 보이게 다시 맞춥니다(mapFitVersion).
  Future<Position?> locateMe() {
    if (locate == null) return Future.value(null);
    return _locating ??= _locate(locate!).whenComplete(() => _locating = null);
  }

  Future<Position?> _locate(LocateFn find) async {
    Position? found;
    try {
      final p = await find();
      if (isDisposed) return null;
      if (inJeju(p.lat, p.lng)) {
        found = roundPosition(p.lat, p.lng); // 서버에 보내는 위치는 약 10m 단위로만
        base = (lat: found.lat, lng: found.lng, label: '내 위치');
        locateNote = null;
      } else {
        base = defaultPosition;
        locateNote = '내 위치가 제주도 밖이라 ${defaultPosition.label} 기준으로 보여 드려요.';
      }
    } on LocateException catch (e) {
      if (isDisposed) return null;
      locateNote = e.message;
    } catch (_) {
      if (isDisposed) return null;
      locateNote = '내 위치를 찾지 못했어요.';
    }
    notifyListeners();
    if (found != null) {
      sort = 'near';
      q = '';
      picked = null;
      await reload(refitMap: true);
    }
    return found;
  }

  Future<void> _loadSearches() async {
    final saved = await history.load();
    if (isDisposed) return;
    searches = saved;
    notifyListeners();
  }

  void _saveSearches(List<String> next) {
    searches = next;
    notifyListeners();
    history.save(next); // 기다리지 않음: 저장이 늦어도 화면은 바로 바뀜
  }

  /// 최근 검색어 하나 지우기
  void removeSearchHistory(String text) => _saveSearches(removeSearch(searches, text));

  /// 최근 검색어 모두 지우기
  void clearSearchHistory() => _saveSearches(const []);

  Future<void> _loadNames() async {
    try {
      final names = await api.getOreumNames();
      if (isDisposed) return;
      oreumNames = names;
      notifyListeners();
    } on ApiException {
      // 추천 없이 검색만 됩니다.
    }
  }

  // ---- 조건 바꾸기: 바꾸면 "더 보기"와 "고른 코스"는 처음으로 ----

  Future<void> setBand(String value) => _change(() => band = value);
  Future<void> setDifficulty(String value) => _change(() => difficulty = difficulty == value ? '' : value);
  Future<void> setSort(String value) => _change(() => sort = value);

  /// 즐겨찾기가 바뀌면 목록을 처음부터 다시 받아 ♥ 코스를 맨 위로(순서가 바뀌어 cursor 를 이어 쓸 수 없음). 지도 확대는 그대로.
  /// 지도에서 코스를 고른 동안에는 "가까운 10개" 목록이라 값만 바꿔 두고, "원래 목록으로" 때 반영됩니다.
  Future<void> setFav(List<int> ids) async {
    if (listEquals(ids, fav)) return;
    fav = List.unmodifiable(ids);
    if (picked != null) return;
    await reload();
  }

  /// 거리·난이도를 한 번에 (내 맞춤 추천 칩)
  Future<void> applyFilters({required String band, required String difficulty}) => _change(() {
    this.band = band;
    this.difficulty = difficulty;
  });
  Future<void> search(String text) {
    final next = addSearch(searches, text); // 빈 글(검색 지우기)은 기록하지 않음
    if (!identical(next, searches)) _saveSearches(next);
    return _change(() => q = cleanSearch(text));
  }

  Future<void> _change(void Function() apply) {
    apply();
    picked = null;
    return reload(refitMap: true);
  }

  /// "더 보기": 같은 조건 + 앞 응답의 nextCursor 로 다음 10개를 이어 붙임.
  /// 받는 중이면 또 누르지 않음(빠르게 두 번 눌러도 한 번만 받음).
  Future<void> more() async {
    if (!canMore || loadingMore || loading) return;
    loadingMore = true;
    moreError = null;
    notifyListeners();
    await _fetchList(keepItems: true);
  }

  /// 지도에서 코스를 고름 → 그 코스 포함 가까운 10개 (화면의 "가까운 코스 10개"와 개수를 맞추려고 고른 코스도 셈)
  Future<void> pick(CourseSummary course) async {
    if (picked?.id == course.id) return;
    picked = course;
    final id = ++_requestId;
    loading = true;
    error = null;
    notifyListeners();
    try {
      final near = await api.getCourses(lat: course.startLat, lng: course.startLng, sort: 'near', size: listSize);
      if (isDisposed || id != _requestId) return;
      items = [course, ...near.items.where((c) => c.id != course.id).take(listSize - 1)];
      source = near.source;
    } on ApiException catch (e) {
      if (isDisposed || id != _requestId) return;
      error = e.message;
    }
    loading = false;
    notifyListeners();
  }

  /// "원래 목록으로" — 고른 코스에 맞춰 확대했던 지도를 다시 목록 전체에 맞춤
  Future<void> unpick() {
    picked = null;
    return reload(refitMap: true);
  }

  Future<void> reload({bool refitMap = false}) async {
    loading = true;
    error = null;
    moreError = null;
    loadingMore = false;
    notifyListeners();
    await _fetchList(keepItems: false, refitMap: refitMap);
  }

  Future<void> _fetchList({required bool keepItems, bool refitMap = false}) async {
    final id = ++_requestId;
    try {
      // 이어 받기는 처음과 같은 조건 그대로 + cursor 만 더함 (조건이 바뀌면 reload 가 cursor 없이 처음부터)
      final page = await api.getCourses(
          band: band, difficulty: difficulty, sort: sort, lat: lat, lng: lng, q: q, size: size, fav: fav,
          cursor: keepItems ? nextCursor : null);
      if (isDisposed || id != _requestId) return;
      items = keepItems ? appendNew(items, page.items, (c) => c.id) : page.items;
      total = page.total;
      source = page.source;
      nextCursor = page.nextCursor;
      if (refitMap && items.isNotEmpty) mapFitVersion++;
    } on ApiException catch (e) {
      if (isDisposed || id != _requestId) return;
      if (keepItems) {
        moreError = e.message; // 받아 둔 목록과 cursor 는 그대로 → "다시 시도"가 같은 자리부터
      } else {
        items = [];
        nextCursor = null;
        error = e.message;
      }
    }
    loading = false;
    loadingMore = false;
    notifyListeners();
  }
}
