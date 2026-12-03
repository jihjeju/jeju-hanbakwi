// 코치 챗봇의 기기 번호와 본인 Gemini 키를 이 기기에만 저장합니다. (웹 hooks/useChat.ts 와 같은 일)
// 로그인이 아직 없어 서버는 기기 번호로 무료 3번·분당 횟수를 셉니다. 본인 키는 서버에 저장하지 않습니다.
import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

import 'models/chat.dart';

/// 기기 번호 모양 (서버와 같음: 8~64자, 영문·숫자·-)
bool isDeviceId(String? v) => v != null && RegExp(r'^[A-Za-z0-9-]{8,64}$').hasMatch(v);

/// 본인 키 모양 (서버와 같음: 10~200자, 영문·숫자·_-.) — 진짜 키인지는 Gemini 가 판단
bool isGeminiKey(String v) => RegExp(r'^[A-Za-z0-9_\-.]{10,200}$').hasMatch(v.trim());

/// 화면에 키를 다 보여 주지 않음: 앞 4자 + 뒤 4자
String maskKey(String key) => key.length <= 8 ? '••••' : '${key.substring(0, 4)}••••${key.substring(key.length - 4)}';

/// 질문 칸 위 한 줄 (웹 lib/chat.ts usageText 와 같음): 본인 키 → "내 키로", 서버에 AI 가 없으면 "", 그 밖엔 남은 무료 횟수
String usageText(ChatUsage? usage, bool hasOwnKey) {
  if (hasOwnKey) return '내 Gemini 키로 물어봐요';
  if (usage == null || usage.ai == 'rule') return '';
  return usage.freeLeft > 0
      ? '무료 ${usage.freeLeft}번 남음 (기기마다 ${usage.freeTotal}번)'
      : '무료를 다 썼어요 — 본인 Gemini 키를 넣어 주세요';
}

/// 무작위 기기 번호 (32자 16진수). 안전한 난수를 씁니다.
String newDeviceId([Random? random]) {
  final r = random ?? Random.secure();
  return [for (var i = 0; i < 16; i++) r.nextInt(256).toRadixString(16).padLeft(2, '0')].join();
}

abstract class ChatAccessStore {
  /// 저장된 기기 번호 (없으면 새로 만들어 저장)
  Future<String> deviceId();
  Future<String> ownKey();

  /// 빈 글이면 지우기
  Future<void> saveOwnKey(String key);
}

/// 휴대폰에 저장 (앱을 껐다 켜도 남음). 저장이 안 되면 이번 실행 동안만 기억합니다.
class PrefsChatAccessStore implements ChatAccessStore {
  static const _device = 'chat_device', _key = 'gemini_key';
  String? _memoryDevice;
  String _memoryKey = '';

  @override
  Future<String> deviceId() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_device);
      if (isDeviceId(saved)) return saved!;
      final made = newDeviceId();
      await prefs.setString(_device, made);
      return made;
    } catch (_) {
      return _memoryDevice ??= newDeviceId();
    }
  }

  @override
  Future<String> ownKey() async {
    try {
      return (await SharedPreferences.getInstance()).getString(_key) ?? '';
    } catch (_) {
      return _memoryKey;
    }
  }

  @override
  Future<void> saveOwnKey(String key) async {
    _memoryKey = key.trim();
    try {
      final prefs = await SharedPreferences.getInstance();
      if (_memoryKey.isEmpty) {
        await prefs.remove(_key);
      } else {
        await prefs.setString(_key, _memoryKey);
      }
    } catch (_) {}
  }
}

/// 메모리에만 (테스트용)
class MemoryChatAccessStore implements ChatAccessStore {
  MemoryChatAccessStore({this.device = 'test-device-0001', this.key = ''});
  String device;
  String key;

  @override
  Future<String> deviceId() async => device;

  @override
  Future<String> ownKey() async => key;

  @override
  Future<void> saveOwnKey(String k) async => key = k.trim();
}
