import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/artrun.dart';
import 'safe_notifier.dart';

/// 아트런 탭의 상태: 도형·구역 목록, 지금 보여 주는 도형의 후보 3개, 고른 후보.
/// "코스 생성하기"는 서버가 아무 도형이나 골라 줌(지금 도형은 빼고).
class ArtrunController extends ChangeNotifier with SafeNotifier {
  ArtrunController({required this.api});

  final ApiClient api;

  List<ArtShape> shapes = [];
  List<ArtZone> zones = [];
  ArtRun? run;
  int picked = 1; // 고른 후보 번호
  bool loading = false;
  String? error; // 서버 문제 (다시 시도 버튼)
  String notice = ''; // 단어에 맞는 도형이 없을 때 안내 (지금 코스는 그대로 둠)

  String get zone => run?.zone.key ?? (zones.isEmpty ? '' : zones.first.key);

  /// 고른 후보 (없는 번호면 첫 번째, 후보가 없으면 null)
  ArtCandidate? get candidate {
    final cands = run?.candidates ?? const <ArtCandidate>[];
    if (cands.isEmpty) return null;
    return cands.firstWhere((c) => c.rank == picked, orElse: () => cands.first);
  }

  /// 처음: 도형·구역 목록 + 아무 도형 하나
  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final list = await api.getArtShapes();
      if (isDisposed) return;
      shapes = list.shapes;
      zones = list.zones;
    } on ApiException catch (e) {
      if (isDisposed) return;
      error = e.message;
      loading = false;
      notifyListeners();
      return;
    }
    await generate();
  }

  /// "코스 생성하기" / "다시 생성": 지금 도형은 빼고 아무 도형
  Future<void> generate() => _fetch(zone: zone, exclude: run?.shape.key ?? '');

  Future<void> pickShape(String key) => _fetch(shape: key, zone: zone);

  Future<void> search(String word) => word.trim().isEmpty ? Future.value() : _fetch(word: word.trim(), zone: zone);

  Future<void> setZone(String key) => _fetch(shape: run?.shape.key ?? '', zone: key);

  void pick(int rank) {
    if (picked == rank) return;
    picked = rank;
    notifyListeners();
  }

  Future<void> _fetch({String shape = '', String word = '', String zone = '', String exclude = ''}) async {
    loading = true;
    error = null;
    notice = '';
    notifyListeners();
    try {
      final r = await api.getArtrun(shape: shape, word: word, zone: zone, exclude: exclude);
      if (isDisposed) return;
      run = r;
      picked = 1;
    } on ApiException catch (e) {
      if (isDisposed) return;
      if (e.isNotFound && word.isNotEmpty) {
        notice = "'$word' 에 맞는 도형이 아직 없어요. 이런 단어를 써 보세요: ${shapes.map((s) => s.name).join(' · ')}";
      } else {
        error = e.message;
      }
    }
    loading = false;
    notifyListeners();
  }
}
