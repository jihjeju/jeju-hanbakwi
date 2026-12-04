// 오프라인 저장: 오름 안은 통신이 약해서, 코스 상세와 그 둘레 지도 타일을 휴대폰에 미리 받아 둡니다.
// 계산(어떤 타일을 받을지 · 용량 · 날짜 · 지울 타일)은 순수 함수로, 파일 읽고 쓰기는 OfflineStore 가 맡습니다.
// (테스트에서는 MemoryOfflineStore 를 넣음)
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/painting.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import 'models/course.dart';

/// 코스 하나에 받을 타일의 상한. OpenStreetMap 타일 정책은 한꺼번에 많이 받는 것(대량 다운로드)을 막으므로
/// 코스 둘레 몇 화면만 받습니다. 넘으면 가장 크게 확대한 단계부터 뺍니다.
const int offlineTileCap = 60;

/// 받을 확대 단계: 13(오름 둘레 동네) ~ 16(길이 또렷이). 상세 지도는 코스를 16 이하로 맞춰 보여 줍니다.
const int offlineMinZoom = 13;
const int offlineMaxZoom = 16;

/// 이만큼 지난 저장본은 "오래됨"으로 알려 다시 저장하게 합니다(길·출입 안내가 바뀌었을 수 있어서).
const int offlineStaleDays = 30;

/// 타일 하나의 자리 (OpenStreetMap 의 z/x/y)
class TileKey {
  final int z, x, y;
  const TileKey(this.z, this.x, this.y);

  /// 저장소·캐시 키 "z/x/y" (파일 경로로도 씀)
  String get key => '$z/$x/$y';

  String get url => 'https://tile.openstreetmap.org/$z/$x/$y.png';

  @override
  bool operator ==(Object other) => other is TileKey && other.z == z && other.x == x && other.y == y;

  @override
  int get hashCode => Object.hash(z, x, y);

  @override
  String toString() => key;
}

/// 경도 → 타일 x (웹 메르카토르)
int tileX(double lng, int z) => ((lng + 180) / 360 * (1 << z)).floor().clamp(0, (1 << z) - 1);

/// 위도 → 타일 y (웹 메르카토르)
int tileY(double lat, int z) {
  final r = lat * math.pi / 180;
  final y = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * (1 << z);
  return y.floor().clamp(0, (1 << z) - 1);
}

/// 코스 길([경도, 위도] 점들)을 둘러싼 네모 + 둘레 [padM] 미터 안의 타일들.
/// 확대 단계 낮은 것부터 늘어놓고, [cap] 을 넘으면 가장 큰 단계를 통째로 뺍니다(한 단계는 남김).
List<TileKey> tilesForPath(
  List<Pt> path, {
  int minZoom = offlineMinZoom,
  int maxZoom = offlineMaxZoom,
  double padM = 300,
  int cap = offlineTileCap,
}) {
  if (path.isEmpty) return const [];
  var minLng = path.first[0], maxLng = minLng, minLat = path.first[1], maxLat = minLat;
  for (final p in path) {
    minLng = math.min(minLng, p[0]);
    maxLng = math.max(maxLng, p[0]);
    minLat = math.min(minLat, p[1]);
    maxLat = math.max(maxLat, p[1]);
  }
  final dLat = padM / 111320;
  final dLng = padM / (111320 * math.cos((minLat + maxLat) / 2 * math.pi / 180));
  minLng -= dLng;
  maxLng += dLng;
  minLat -= dLat;
  maxLat += dLat;

  List<TileKey> level(int z) => [
    for (var x = tileX(minLng, z); x <= tileX(maxLng, z); x++)
      for (var y = tileY(maxLat, z); y <= tileY(minLat, z); y++) TileKey(z, x, y), // 북쪽이 y 가 작음
  ];

  var top = maxZoom;
  while (true) {
    final all = [for (var z = minZoom; z <= top; z++) ...level(z)];
    if (all.length <= cap || top == minZoom) return all.length <= cap ? all : all.take(cap).toList();
    top--;
  }
}

/// 코스 자료를 글로 저장했을 때의 바이트 수 (용량 표시용)
int utf8Length(Map<String, dynamic> json) => utf8.encode(jsonEncode(json)).length;

/// 820 → "820B", 51200 → "50KB", 1468006 → "1.4MB"
String formatBytes(int bytes) {
  if (bytes < 1024) return '${bytes}B';
  if (bytes < 1024 * 1024) return '${(bytes / 1024).round()}KB';
  final mb = bytes / (1024 * 1024);
  return '${mb.toStringAsFixed(mb < 10 ? 1 : 0)}MB';
}

/// 저장한 날짜 → "2026. 12. 3."
String formatSavedDate(DateTime d) => '${d.year}. ${d.month}. ${d.day}.';

/// 다시 저장하라고 알릴 만큼 오래됐나
bool isStaleSave(DateTime savedAt, DateTime now, {int days = offlineStaleDays}) => now.difference(savedAt).inDays >= days;

/// 코스를 지울 때 함께 지울 타일: 그 코스의 타일 중 다른 저장 코스가 쓰지 않는 것 (가까운 코스끼리 타일을 나눠 씀)
Set<String> orphanTiles(Iterable<String> removed, Iterable<OfflineEntry> others) {
  final used = {for (final e in others) ...e.tiles};
  return {for (final k in removed) if (!used.contains(k)) k};
}

/// 저장해 둔 코스 하나
class OfflineEntry {
  final int id;
  final DateTime savedAt;
  final List<String> tiles; // 이 코스에 쓰는 타일 키 "z/x/y"
  final int bytes; // 코스 자료 + 타일 용량(바이트)
  final Map<String, dynamic> courseJson; // 서버의 코스 상세 응답 그대로 (docs/api.md 의 Course)

  OfflineEntry({required this.id, required this.savedAt, required this.tiles, required this.bytes, required this.courseJson});

  /// 읽은 코스 (한 번만 풀어 둠)
  late final Course course = Course.fromJson(courseJson);

  Map<String, dynamic> toJson() => {'id': id, 'saved_at': savedAt.toIso8601String(), 'tiles': tiles, 'bytes': bytes, 'course': courseJson};

  factory OfflineEntry.fromJson(Map<String, dynamic> j) => OfflineEntry(
    id: j['id'] as int,
    savedAt: DateTime.parse(j['saved_at'] as String),
    tiles: [for (final t in (j['tiles'] as List? ?? const [])) t as String],
    bytes: j['bytes'] as int? ?? 0,
    courseJson: j['course'] as Map<String, dynamic>,
  );
}

/// 저장 목록 글(JSON) → 코스 번호별 저장본. 깨진 항목은 건너뜀 (코스 모양이 바뀌어 못 읽는 것 포함)
Map<int, OfflineEntry> parseOfflineIndex(String? raw) {
  if (raw == null || raw.isEmpty) return {};
  try {
    final v = jsonDecode(raw);
    if (v is! List) return {};
    final out = <int, OfflineEntry>{};
    for (final item in v) {
      try {
        final e = OfflineEntry.fromJson(item as Map<String, dynamic>);
        e.course; // 읽을 수 있는지 미리 확인
        out[e.id] = e;
      } catch (_) {}
    }
    return out;
  } on FormatException {
    return {};
  }
}

String encodeOfflineIndex(Map<int, OfflineEntry> entries) => jsonEncode([for (final e in entries.values) e.toJson()]);

/// 저장본을 두는 곳 (앱: 휴대폰 파일, 테스트: 메모리)
abstract class OfflineStore {
  Future<Map<int, OfflineEntry>> load();
  Future<void> saveIndex(Map<int, OfflineEntry> entries);
  Future<Set<String>> tileKeys();
  Future<void> writeTile(String key, List<int> bytes);
  Future<void> deleteTile(String key);
  Future<int> tileSize(String key);

  /// 저장한 타일 그림. 지도는 화면을 그리는 중에 바로 물어서 동기로 답합니다(있는지는 tileKeys 로 미리 앎).
  ImageProvider tileImage(String key);
}

/// 휴대폰의 앱 전용 폴더(지워지지 않는 곳)에 저장: offline/index.json + offline/tiles/z/x/y.png
class FileOfflineStore implements OfflineStore {
  FileOfflineStore({Future<Directory> Function()? root}) : _root = root ?? getApplicationSupportDirectory;

  final Future<Directory> Function() _root;
  Directory? _dir;

  Future<Directory> _base() async => _dir ??= Directory('${(await _root()).path}/offline');
  File _tile(String key) => File('${_dir!.path}/tiles/$key.png');

  @override
  Future<Map<int, OfflineEntry>> load() async {
    final f = File('${(await _base()).path}/index.json');
    return parseOfflineIndex(await f.exists() ? await f.readAsString() : null);
  }

  @override
  Future<void> saveIndex(Map<int, OfflineEntry> entries) async {
    final f = File('${(await _base()).path}/index.json');
    await f.parent.create(recursive: true);
    // 쓰다가 앱이 꺼져도 목록이 깨지지 않게 다른 이름으로 쓴 뒤 바꿔 끼움
    final tmp = File('${f.path}.tmp');
    await tmp.writeAsString(encodeOfflineIndex(entries), flush: true);
    await tmp.rename(f.path);
  }

  @override
  Future<Set<String>> tileKeys() async {
    final dir = Directory('${(await _base()).path}/tiles');
    if (!await dir.exists()) return {};
    final base = dir.path.length + 1;
    return {
      await for (final f in dir.list(recursive: true))
        if (f is File && f.path.endsWith('.png')) f.path.substring(base, f.path.length - 4).replaceAll('\\', '/'),
    };
  }

  @override
  Future<void> writeTile(String key, List<int> bytes) async {
    await _base();
    final f = _tile(key);
    await f.parent.create(recursive: true);
    await f.writeAsBytes(bytes, flush: true);
  }

  @override
  Future<void> deleteTile(String key) async {
    await _base();
    final f = _tile(key);
    if (await f.exists()) await f.delete();
  }

  @override
  Future<int> tileSize(String key) async {
    await _base();
    final f = _tile(key);
    return await f.exists() ? await f.length() : 0;
  }

  @override
  ImageProvider tileImage(String key) => FileImage(_tile(key));
}

/// 메모리에만 (테스트용)
class MemoryOfflineStore implements OfflineStore {
  final Map<int, OfflineEntry> entries = {};
  final Map<String, List<int>> tiles = {};

  @override
  Future<Map<int, OfflineEntry>> load() async => Map.of(entries);

  @override
  Future<void> saveIndex(Map<int, OfflineEntry> next) async => entries
    ..clear()
    ..addAll(next);

  @override
  Future<Set<String>> tileKeys() async => tiles.keys.toSet();

  @override
  Future<void> writeTile(String key, List<int> bytes) async => tiles[key] = bytes;

  @override
  Future<void> deleteTile(String key) async => tiles.remove(key);

  @override
  Future<int> tileSize(String key) async => tiles[key]?.length ?? 0;

  @override
  ImageProvider tileImage(String key) => MemoryImage(Uint8List.fromList(tiles[key] ?? const []));
}

/// 타일 하나 받기 (테스트에서는 가짜를 넣음)
typedef TileFetch = Future<List<int>> Function(TileKey tile);

/// OpenStreetMap 에서 타일 받기. 정책대로 앱을 알아볼 수 있는 이름(User-Agent)을 붙입니다(지도와 같은 이름).
TileFetch osmTileFetch({http.Client? client}) {
  final c = client ?? http.Client();
  return (tile) async {
    final res = await c.get(Uri.parse(tile.url), headers: {'User-Agent': 'flutter_map (com.goldmagnet.jejuhanbakwi)'}).timeout(const Duration(seconds: 20));
    if (res.statusCode != 200) throw HttpException('타일 ${tile.key}: ${res.statusCode}');
    return res.bodyBytes;
  };
}
