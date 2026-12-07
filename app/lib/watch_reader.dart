// 워치 기록 읽기 서비스: Health Connect(안드로이드)에서 달리기 기록을 읽어 WatchRun 으로 바꿉니다.
// 화면·컨트롤러는 WatchReader 모양만 알고, 테스트에서는 가짜 읽기를 넣습니다(test/watch_test.dart).
// 기록은 서버에 올리지 않고 휴대폰에서 읽어 보여 주기만 합니다.
import 'dart:io' show Platform;

import 'package:health/health.dart';

import 'watch.dart';

/// Health Connect 를 쓸 수 있나
enum WatchAvailability {
  ready, // 쓸 수 있음
  needsUpdate, // 설치·업데이트가 필요함 (안드로이드 13 이하는 Play 스토어 앱)
  unavailable, // 이 휴대폰에서는 못 씀 (아이폰 · 안드로이드 9 미만 · 업무 프로필 등)
}

abstract class WatchReader {
  Future<WatchAvailability> availability();

  /// 달리기 기록을 읽을 권한이 이미 있나
  Future<bool> hasAccess();

  /// Health Connect 권한 창을 띄움. 운동 기록을 읽게 허용하면 true
  Future<bool> requestAccess();

  /// Health Connect 설치·업데이트 화면(Play 스토어)을 엶
  Future<void> install();

  /// 최근 [watchDays]일 달리기 (최근 것부터)
  Future<List<WatchRun>> recentRuns();
}

/// 진짜 Health Connect 읽기 (pub.dev 의 health 패키지)
class HealthConnectReader implements WatchReader {
  HealthConnectReader([Health? health]) : _health = health ?? Health();

  final Health _health;
  bool _configured = false;

  // 운동(달리기) · 거리(운동의 총거리를 읽으려면 필요) · 심박 · 운동 경로. 모두 읽기만
  static const _types = [HealthDataType.WORKOUT, HealthDataType.DISTANCE_DELTA, HealthDataType.HEART_RATE, HealthDataType.WORKOUT_ROUTE];

  static const _running = {HealthWorkoutActivityType.RUNNING, HealthWorkoutActivityType.RUNNING_TREADMILL};

  Future<void> _ready() async {
    if (_configured) return;
    await _health.configure();
    _configured = true;
  }

  @override
  Future<WatchAvailability> availability() async {
    if (!Platform.isAndroid) return WatchAvailability.unavailable; // 애플워치(HealthKit)는 아직 안 만듦
    final s = await _health.getHealthConnectSdkStatus();
    return switch (s) {
      HealthConnectSdkStatus.sdkAvailable => WatchAvailability.ready,
      HealthConnectSdkStatus.sdkUnavailableProviderUpdateRequired => WatchAvailability.needsUpdate,
      _ => WatchAvailability.unavailable,
    };
  }

  @override
  Future<bool> hasAccess() async {
    await _ready();
    // 하나씩 물어야 정확함: 여러 개를 함께 물으면 모두 있을 때만 true. 운동 기록만 있으면 목록은 보여 줄 수 있음
    return await _health.hasPermissions([HealthDataType.WORKOUT]) ?? false;
  }

  @override
  Future<bool> requestAccess() async {
    await _ready();
    await _health.requestAuthorization(_types);
    return hasAccess();
  }

  @override
  Future<void> install() => _health.installHealthConnect();

  @override
  Future<List<WatchRun>> recentRuns() async {
    await _ready();
    final now = DateTime.now();
    final from = now.subtract(const Duration(days: watchDays));
    final workouts = await _health.getHealthDataFromTypes(types: [HealthDataType.WORKOUT], startTime: from, endTime: now);
    final runs = workouts.where((p) => p.value is WorkoutHealthValue && _running.contains((p.value as WorkoutHealthValue).workoutActivityType)).toList();
    if (runs.isEmpty) return [];

    final routes = await _routes(from, now);
    final out = <WatchRun>[];
    for (final p in runs) {
      final w = p.value as WorkoutHealthValue;
      final route = routes[p.uuid];
      out.add(WatchRun(
        id: p.uuid,
        start: p.dateFrom,
        end: p.dateTo,
        distanceM: w.totalDistance?.toDouble(),
        heartRates: await _heartRates(p.dateFrom, p.dateTo),
        route: route?.points ?? const [],
        routeNeedsConsent: route?.needsConsent ?? false,
        source: p.sourceName,
        device: p.deviceModel,
      ));
    }
    out.sort((a, b) => b.start.compareTo(a.start));
    return out;
  }

  /// 운동 경로를 운동 번호별로. 경로 권한이 없거나 읽기에 실패하면 빈 표(경로 없이 목록은 보여 줌)
  Future<Map<String, ({List<List<double>> points, bool needsConsent})>> _routes(DateTime from, DateTime to) async {
    try {
      final list = await _health.getHealthDataFromTypes(types: [HealthDataType.WORKOUT_ROUTE], startTime: from, endTime: to);
      return {
        for (final p in list)
          if (p.value is WorkoutRouteHealthValue)
            p.uuid: (
              points: [for (final l in (p.value as WorkoutRouteHealthValue).locations) [l.longitude, l.latitude]],
              needsConsent: p.metadata?['route_requires_consent'] == true,
            ),
      };
    } catch (_) {
      return {};
    }
  }

  /// 달리는 동안의 심박 값들. 심박 권한이 없으면 빈 목록
  Future<List<num>> _heartRates(DateTime from, DateTime to) async {
    try {
      final list = await _health.getHealthDataFromTypes(types: [HealthDataType.HEART_RATE], startTime: from, endTime: to);
      return [for (final p in list) if (p.value is NumericHealthValue) (p.value as NumericHealthValue).numericValue];
    } catch (_) {
      return [];
    }
  }
}
