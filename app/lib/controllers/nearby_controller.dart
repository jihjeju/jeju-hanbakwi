import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/nearby.dart';
import 'safe_notifier.dart';

/// 코스 상세의 "출발점 근처" 상태: 불러오는 중 · 시설 목록 · 오류(다시 시도).
/// 목록 칸과 지도 표지가 같은 컨트롤러를 봅니다.
class NearbyController extends ChangeNotifier with SafeNotifier {
  NearbyController({required this.api, required this.lat, required this.lng});

  final ApiClient api;
  final double lat;
  final double lng;

  Nearby? nearby;
  bool loading = true;
  String? error;

  /// 지도에 그릴 시설 (아직 없거나 실패하면 빈 목록)
  List<NearbyPlace> get places => nearby?.items ?? const [];

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final n = await api.getNearby(lat, lng);
      if (isDisposed) return;
      nearby = n;
    } on ApiException catch (e) {
      if (isDisposed) return;
      error = e.message;
    } catch (_) {
      // 응답 모양이 바뀌었을 때도 화면이 죽지 않게
      if (isDisposed) return;
      error = '근처 시설을 불러오지 못했어요.';
    }
    loading = false;
    notifyListeners();
  }
}
