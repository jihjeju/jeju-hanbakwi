// 휴대폰 나침반 (달리기 화살표·내비 보기 방향). 컨트롤러는 CompassFn 모양만 알고, 센서를 읽는 일은 deviceCompass 하나에 둡니다.
// 테스트에서는 가짜 흐름을 넣습니다.
import 'package:flutter_compass/flutter_compass.dart';

/// 휴대폰 윗부분이 가리키는 방향(°, 북 0, 시계 방향)을 계속 흘려보내는 함수 모양
typedef CompassFn = Stream<double> Function();

/// 휴대폰 나침반. 자기 센서·자이로를 휴대폰이 합쳐 계산한 방향이라 기울여 들어도 비교적 맞음.
/// 나침반이 없는 휴대폰은 값이 오지 않으므로 GPS 이동 방향만 쓰게 됨
Stream<double> deviceCompass() => (FlutterCompass.events ?? const Stream<CompassEvent>.empty())
    .where((e) => e.heading != null)
    .map((e) => (e.heading! % 360 + 360) % 360); // 안드로이드는 -180~180 으로 줄 때가 있어 0~360 으로
