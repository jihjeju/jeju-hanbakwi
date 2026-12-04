import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/oreum_point.dart';
import 'safe_notifier.dart';

/// 내 코스의 "오름 도장 지도" 칸 상태: 오름 점 불러오는 중 · 점들 · 오류(다시 시도) · 고른 도장.
/// 완주한 코스는 MyCoursesController 가 받고, 도장 계산은 stamps.dart 가 합니다.
class OreumStampsController extends ChangeNotifier with SafeNotifier {
  OreumStampsController({required this.api});

  final ApiClient api;

  List<OreumPoint>? points;
  bool loading = true;
  String? error;
  int? pickedId; // 고른 도장(오름 id)

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final list = await api.getOreumPoints();
      if (isDisposed) return;
      points = list;
    } on ApiException catch (e) {
      if (isDisposed) return;
      error = e.message;
    } catch (_) {
      // 응답 모양이 바뀌었을 때도 화면이 죽지 않게
      if (isDisposed) return;
      error = '오름 위치를 불러오지 못했어요.';
    }
    loading = false;
    notifyListeners();
  }

  /// 도장을 누름: 같은 도장을 다시 누르면 닫힘
  void pick(int oreumId) {
    pickedId = pickedId == oreumId ? null : oreumId;
    notifyListeners();
  }
}
