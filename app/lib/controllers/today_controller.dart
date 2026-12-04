import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/weather.dart';
import 'safe_notifier.dart';

/// 첫 화면 "오늘 달리기 좋은 코스" 카드 상태. 날씨를 못 받으면(오류) today 가 null 이라 카드를 숨깁니다 —
/// 날씨 없이 고른 추천은 의미가 없어서. 기준 위치가 바뀌면(지도 ◎) 그 위치로 다시 불러옵니다.
class TodayController extends ChangeNotifier with SafeNotifier {
  TodayController({required this.api});

  final ApiClient api;

  TodayCourses? today;
  bool loading = false;
  (double, double)? _at; // 마지막으로 부른 위치 (같은 위치면 다시 부르지 않음)

  /// 보여 줄 것이 있는지 (불러오는 중 · 오류 · 코스 없음이면 카드를 숨김)
  bool get visible => !loading && today != null && today!.items.isNotEmpty;

  Future<void> load(double lat, double lng, {bool force = false}) async {
    if (!force && _at == (lat, lng)) return;
    _at = (lat, lng);
    loading = true;
    notifyListeners();
    TodayCourses? found;
    try {
      found = await api.getTodayCourses(lat, lng);
    } catch (_) {
      found = null; // 503(날씨 없음)·서버 꺼짐·응답 모양 바뀜 모두 카드만 숨김
    }
    if (isDisposed || _at != (lat, lng)) return; // 그새 위치가 또 바뀌었으면 옛 답은 버림
    today = found;
    loading = false;
    notifyListeners();
  }
}
