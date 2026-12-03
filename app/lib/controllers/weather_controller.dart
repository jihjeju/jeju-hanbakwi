import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/weather.dart';
import 'safe_notifier.dart';

/// 코스 상세의 "오늘 달리기 날씨" 칸 상태: 불러오는 중 · 날씨 · 오류(다시 시도).
class WeatherController extends ChangeNotifier with SafeNotifier {
  WeatherController({required this.api, required this.lat, required this.lng});

  final ApiClient api;
  final double lat;
  final double lng;

  Weather? weather;
  bool loading = true;
  String? error;

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final w = await api.getWeather(lat, lng);
      if (isDisposed) return;
      weather = w;
    } on ApiException catch (e) {
      if (isDisposed) return;
      error = e.message;
    } catch (_) {
      // 응답 모양이 바뀌었을 때도 화면이 죽지 않게
      if (isDisposed) return;
      error = '날씨를 불러오지 못했어요.';
    }
    loading = false;
    notifyListeners();
  }
}
