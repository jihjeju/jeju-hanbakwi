// 내 위치 찾기 (아트런 "내 위치" 칸). 화면·컨트롤러는 이 모양만 알고, 휴대폰 위치를 읽는 일은 deviceLocate 하나에 둡니다.
// 테스트에서는 AppScope 에 가짜 locateFn 을 넣습니다.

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

/// 휴대폰 위치 읽기 — 위치 패키지(geolocator)를 넣기 전이라 아직 안내만 합니다.
Future<Position> deviceLocate() async => throw const LocateException('이 앱 버전에서는 아직 내 위치를 읽을 수 없어요.');
