// 내 위치 찾기 (아트런 "내 위치" 칸). 화면·컨트롤러는 이 모양만 알고, 휴대폰 위치를 읽는 일은 deviceLocate 하나에 둡니다.
// 테스트에서는 AppScope 에 가짜 locateFn 을 넣습니다.
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart' as geo;

import 'brand.dart' show Brand;
import 'run.dart' show Fix;

typedef Position = ({double lat, double lng});
typedef LocateFn = Future<Position> Function();

/// 위치를 못 찾은 이유 (화면에 그대로 보여 줌)
class LocateException implements Exception {
  final String message;
  const LocateException(this.message);

  @override
  String toString() => message;
}

/// 서버에 보내는 내 위치: 소수 넷째 자리(약 10m)까지만 (웹 lib/artrun.ts roundPosition 과 같음)
Position roundPosition(double lat, double lng) =>
    (lat: (lat * 1e4).roundToDouble() / 1e4, lng: (lng * 1e4).roundToDouble() / 1e4);

/// 위치 켜짐 확인 → 권한 묻기. 안 되면 이유를 담은 LocateException ([deniedMessage] 는 권한을 거절했을 때 보일 말)
Future<void> _ensureLocation(String deniedMessage) async {
  if (!await geo.Geolocator.isLocationServiceEnabled()) {
    throw const LocateException('휴대폰 위치가 꺼져 있어요. 설정에서 위치를 켠 뒤 다시 눌러 주세요.');
  }
  var permission = await geo.Geolocator.checkPermission();
  if (permission == geo.LocationPermission.denied) permission = await geo.Geolocator.requestPermission();
  if (permission == geo.LocationPermission.denied) throw LocateException(deniedMessage);
  if (permission == geo.LocationPermission.deniedForever) {
    throw const LocateException('위치 권한이 꺼져 있어요. 휴대폰 설정 > 앱 > 제주오름 > 권한에서 위치를 허용해 주세요.');
  }
}

/// 휴대폰 위치 읽기: 위치 켜짐 확인 → 권한 묻기 → 한 번 읽기. 못 읽으면 이유를 담은 LocateException.
Future<Position> deviceLocate() async {
  await _ensureLocation('위치 권한을 허용해야 내 위치에서 출발하는 코스를 만들 수 있어요.');
  try {
    // 안드로이드는 휴대폰 기본 위치(GPS)로 읽음 — 구글 위치 서비스를 거치면 "위치 정확도" 동의 창이 따로 뜸
    final settings = defaultTargetPlatform == TargetPlatform.android
        ? geo.AndroidSettings(accuracy: geo.LocationAccuracy.high, timeLimit: const Duration(seconds: 15), forceLocationManager: true)
        : const geo.LocationSettings(accuracy: geo.LocationAccuracy.high, timeLimit: Duration(seconds: 15));
    final p = await geo.Geolocator.getCurrentPosition(locationSettings: settings);
    return (lat: p.latitude, lng: p.longitude);
  } on TimeoutException {
    throw const LocateException('위치를 찾는 데 너무 오래 걸렸어요. 잠시 뒤 다시 눌러 주세요.');
  } catch (_) {
    throw const LocateException('이 휴대폰에서 위치를 찾지 못했어요.');
  }
}

/// 달리기 중 위치를 계속 받는 함수 모양 (테스트에서는 가짜 흐름을 넣음)
typedef TrackFn = Stream<Fix> Function();

/// 휴대폰 위치를 계속 받기 (달리기 기록). 러너는 휴대폰을 주머니에 넣고 화면을 끄므로, 안드로이드는
/// "포그라운드 서비스"(알림 줄에 늘 떠 있는 알림)로 받아 화면을 끄거나 앱을 내려도 계속 받습니다.
/// 달리기를 끝내면(흐름 구독을 끊으면) 알림도 사라짐. 권한이 없거나 위치가 꺼지면 흐름에 LocateException 을 흘려보냄.
/// async* 로 쓰지 않는 이유: async* 는 다음 위치가 올 때까지 구독 끊기를 미뤄서, 제자리에 서서 끝내면 알림이 남음.
Stream<Fix> deviceTrack() => Stream.fromFuture(_ensureLocation('위치 권한을 허용해야 달린 거리를 잴 수 있어요.'))
    .asyncExpand((_) => _positions());

Stream<Fix> _positions() {
  // 5m 움직일 때마다 받음. 안드로이드는 휴대폰 기본 위치(GPS)로 (이유는 deviceLocate 와 같음)
  final settings = defaultTargetPlatform == TargetPlatform.android
      ? geo.AndroidSettings(
          accuracy: geo.LocationAccuracy.best,
          distanceFilter: 5,
          forceLocationManager: true,
          foregroundNotificationConfig: const geo.ForegroundNotificationConfig(
            notificationTitle: '${Brand.name} 달리기 기록 중',
            notificationText: '화면을 꺼도 달린 거리를 계속 재요.',
            notificationChannelName: '달리기 기록',
            enableWakeLock: true, // 화면이 꺼져도 휴대폰이 잠들지 않고 위치를 처리하게
            setOngoing: true, // 달리는 중에 실수로 밀어서 지우지 않게
          ),
        )
      : const geo.LocationSettings(accuracy: geo.LocationAccuracy.best, distanceFilter: 5);
  return geo.Geolocator.getPositionStream(locationSettings: settings)
      .map<Fix>((p) => (at: <double>[p.longitude, p.latitude], time: DateTime.now()))
      .handleError(
        (Object _) => throw const LocateException('휴대폰 위치(GPS)가 꺼졌어요. 위치를 켜면 다시 기록해요.'),
        test: (e) => e is geo.LocationServiceDisabledException,
      );
}
