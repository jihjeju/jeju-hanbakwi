import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

import '../api/api_client.dart';
import '../models/course.dart';
import '../offline.dart';
import 'safe_notifier.dart';

/// 오프라인 저장한 코스들의 상태. 앱 전체가 하나를 함께 씁니다(AppScope.offline).
/// 저장: 서버의 코스 상세 응답 + 코스 둘레 지도 타일(상한 [offlineTileCap]개)을 한 장씩 차례로 받아 둡니다.
class OfflineController extends ChangeNotifier with SafeNotifier {
  OfflineController({required this.api, required this.store, TileFetch? fetch, DateTime Function()? now})
    : _fetch = fetch ?? osmTileFetch(),
      _now = now ?? DateTime.now;

  final ApiClient api;
  final OfflineStore store;
  final TileFetch _fetch;
  final DateTime Function() _now;

  Map<int, OfflineEntry> _entries = {};
  Set<String> _tiles = {};
  final Map<int, double> _progress = {}; // 저장 중인 코스 → 0~1
  final Map<int, String> _errors = {}; // 마지막 저장이 실패한 코스 → 안내 글
  Future<void>? _loading;

  bool isSaved(int id) => _entries.containsKey(id);
  OfflineEntry? entry(int id) => _entries[id];
  double? progress(int id) => _progress[id];
  bool isSaving(int id) => _progress.containsKey(id);
  String? error(int id) => _errors[id];
  bool isStale(int id) => _entries[id] != null && isStaleSave(_entries[id]!.savedAt, _now());

  /// 저장한 코스들 (최근 저장 순) — 내 코스 화면의 "오프라인 저장한 코스"
  List<OfflineEntry> get entries => _entries.values.toList()..sort((a, b) => b.savedAt.compareTo(a.savedAt));

  /// 지도가 타일마다 묻는 곳: 저장한 타일이면 그 그림, 없으면 null(→ 네트워크)
  ImageProvider? savedTile(int z, int x, int y) {
    final key = '$z/$x/$y';
    return _tiles.contains(key) ? store.tileImage(key) : null;
  }

  /// 앱을 켤 때 한 번 불러옴. 여러 곳에서 불러도 한 번만 읽고, 실패하면(테스트·권한) 빈 목록
  Future<void> load() => _loading ??= _load();

  Future<void> _load() async {
    try {
      final entries = await store.load();
      final tiles = await store.tileKeys();
      if (isDisposed) return;
      _entries = entries;
      _tiles = tiles;
      notifyListeners();
    } catch (_) {
      // 저장소를 못 열어도 앱은 지금처럼 온라인으로 씀
    }
  }

  /// 코스를 저장(이미 있으면 새로 받아 덮어씀). 성공하면 true. 실패하면 새로 받은 타일을 치우고 error(id) 에 안내 글
  Future<bool> save(int id) async {
    if (isSaving(id)) return false;
    await load();
    _progress[id] = 0;
    _errors.remove(id);
    notifyListeners();
    final added = <String>[];
    try {
      final json = await api.getCourseJson(id);
      final course = Course.fromJson(json);
      final keys = tilesForPath(course.path.isNotEmpty ? course.path : [[course.startLng, course.startLat]]);
      var bytes = utf8Length(json);
      for (var i = 0; i < keys.length; i++) {
        final key = keys[i].key;
        if (!_tiles.contains(key)) {
          // 한 장씩 차례로 받음(동시에 여러 장 받지 않음 — OSM 타일 서버에 부담을 덜 주려고)
          final data = await _fetch(keys[i]);
          await store.writeTile(key, data);
          added.add(key);
          _tiles.add(key);
          bytes += data.length;
        } else {
          bytes += await store.tileSize(key);
        }
        _progress[id] = (i + 1) / (keys.length + 1);
        notifyListeners();
      }
      final next = {..._entries, id: OfflineEntry(id: id, savedAt: _now(), tiles: [for (final k in keys) k.key], bytes: bytes, courseJson: json)};
      await store.saveIndex(next);
      _entries = next;
      _progress.remove(id);
      notifyListeners();
      return true;
    } catch (e) {
      // 받다 만 타일은 다른 저장 코스가 쓰지 않으면 지움 (반쯤 저장된 코스가 남지 않게)
      for (final key in orphanTiles(added, _entries.values)) {
        _tiles.remove(key);
        try {
          await store.deleteTile(key);
        } catch (_) {}
      }
      _progress.remove(id);
      _errors[id] = e is ApiException ? e.message : '저장하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
      notifyListeners();
      return false;
    }
  }

  /// 저장본 지우기 (다른 저장 코스가 함께 쓰는 타일은 남김)
  Future<void> remove(int id) async {
    await load();
    final gone = _entries[id];
    if (gone == null) return;
    final next = {..._entries}..remove(id);
    _entries = next;
    _errors.remove(id);
    notifyListeners();
    try {
      await store.saveIndex(next);
      for (final key in orphanTiles(gone.tiles, next.values)) {
        _tiles.remove(key);
        await store.deleteTile(key);
      }
    } catch (_) {
      // 파일을 못 지워도 목록에서는 빠짐 (다음 저장 때 덮어씀)
    }
  }
}
