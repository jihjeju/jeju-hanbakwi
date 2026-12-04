// 달리기 중 휴대폰 기능: 음성 안내 · 진동. (화면은 켜 두지 않음 — 화면을 꺼도 locate.dart 의 deviceTrack 이 계속 기록하므로 배터리를 아낌)
// 컨트롤러는 RunDevice 모양만 알고, 실제 휴대폰 기능은 DeviceRunDevice 한 곳에 둡니다(테스트에서는 기록만 하는 가짜).
import 'package:flutter/services.dart';
import 'package:flutter_tts/flutter_tts.dart';

abstract class RunDevice {
  Future<void> speak(String text);
  Future<void> vibrate();
}

/// 실제 휴대폰. 기능이 안 되는 휴대폰(음성 엔진 없음 등)이어도 달리기 기록은 계속되도록 실패는 조용히 넘어갑니다.
class DeviceRunDevice implements RunDevice {
  final FlutterTts _tts = FlutterTts();
  bool _ready = false;

  @override
  Future<void> speak(String text) async {
    try {
      if (!_ready) {
        await _tts.setLanguage('ko-KR');
        await _tts.setSpeechRate(0.5);
        _ready = true;
      }
      await _tts.speak(text);
    } catch (_) {}
  }

  /// 패키지 없이 Flutter 기본 진동을 세 번 (주머니 속에서도 느끼게)
  @override
  Future<void> vibrate() async {
    try {
      for (var i = 0; i < 3; i++) {
        await HapticFeedback.vibrate();
        await Future<void>.delayed(const Duration(milliseconds: 250));
      }
    } catch (_) {}
  }
}
