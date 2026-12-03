import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../locate.dart';
import '../models/artrun.dart';
import 'safe_notifier.dart';

/// 아트런 탭의 상태 (웹 hooks/useArtrun.ts 와 같음): 내 위치 칸 · 만든 코스 · 고른 후보 · 만드는 중 · 오류.
/// "아트런 만들기": 내 위치 칸이 켜져 있으면 내 위치에서 출발하는 아무 도형, 꺼져 있으면 시내 코스 중 아무거나(지금 도형은 빼고).
class ArtrunController extends ChangeNotifier with SafeNotifier {
  ArtrunController({required this.api, required this.locate});

  final ApiClient api;
  final LocateFn locate;

  ArtRun? run;
  int picked = 1; // 고른 후보 번호
  bool loading = false;
  String? error;

  bool useMine = false; // 내 위치 칸
  bool locating = false;
  String? locateError;
  Position? position; // 약 10m 단위로 줄인 내 위치 (저장하지 않음)

  /// 고른 후보 (없는 번호면 첫 번째, 후보가 없으면 null)
  ArtCandidate? get candidate {
    final cands = run?.candidates ?? const <ArtCandidate>[];
    if (cands.isEmpty) return null;
    return cands.firstWhere((c) => c.rank == picked, orElse: () => cands.first);
  }

  /// 내 위치 칸을 켜야 하는데 아직 위치가 없으면 만들 수 없음
  bool get canMake => !loading && (!useMine || position != null);

  /// 내 위치 칸 켜기·끄기. 켜면 바로 위치를 물어 둠(만들기를 누를 때 기다리지 않게)
  Future<void> toggleMine() async {
    if (useMine) {
      useMine = false;
      notifyListeners();
      return;
    }
    useMine = true;
    locating = true;
    locateError = null;
    notifyListeners();
    try {
      final p = await locate();
      if (isDisposed) return;
      position = roundPosition(p.lat, p.lng);
    } on LocateException catch (e) {
      if (isDisposed) return;
      locateError = e.message;
    }
    locating = false;
    notifyListeners();
  }

  Future<void> make() async {
    if (!canMake) return;
    final exclude = run?.shape.key ?? '';
    final at = useMine ? position : null;
    loading = true;
    error = null;
    notifyListeners();
    try {
      final r = at != null ? await api.getArtrunNear(lat: at.lat, lng: at.lng, exclude: exclude) : await api.getArtrun(exclude: exclude);
      if (isDisposed) return;
      run = r;
      picked = 1;
    } on ApiException catch (e) {
      if (isDisposed) return;
      error = e.message;
    }
    loading = false;
    notifyListeners();
  }

  void pick(int rank) {
    if (picked == rank) return;
    picked = rank;
    notifyListeners();
  }
}
