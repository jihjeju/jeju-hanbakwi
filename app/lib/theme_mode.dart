// 밝은 화면·어두운 화면(다크 모드) 고르기. 고른 것은 이 휴대폰에 기억하고, 고른 적이 없으면 휴대폰 설정을 따릅니다.
// 웹 lib/theme.ts 와 같은 규칙(test/theme_test.dart). 색 값은 theme.dart 의 AppColors 한 곳에만 있습니다.
import 'package:flutter/widgets.dart' show Brightness;
import 'package:shared_preferences/shared_preferences.dart';

enum ThemeChoice { light, dark }

/// 저장한 글 → 고른 테마 (고른 적 없거나 이상한 값이면 null = 휴대폰 설정을 따름)
ThemeChoice? parseThemeChoice(String? raw) => ThemeChoice.values.where((t) => t.name == raw).firstOrNull;

/// 실제로 어두운 화면인지: 고른 것이 있으면 그것, 없으면 휴대폰 설정
bool resolveDark(ThemeChoice? saved, Brightness system) => saved == null ? system == Brightness.dark : saved == ThemeChoice.dark;

/// 고른 테마를 저장하는 곳
abstract class ThemeStore {
  Future<ThemeChoice?> load();
  Future<void> save(ThemeChoice choice);
}

/// 휴대폰에 저장 (앱을 껐다 켜도 남음). 저장이 안 되면 조용히 넘어갑니다.
class PrefsThemeStore implements ThemeStore {
  static const _key = 'theme';

  @override
  Future<ThemeChoice?> load() async {
    try {
      return parseThemeChoice((await SharedPreferences.getInstance()).getString(_key));
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> save(ThemeChoice choice) async {
    try {
      await (await SharedPreferences.getInstance()).setString(_key, choice.name);
    } catch (_) {}
  }
}

/// 메모리에만 (테스트용, 앱 기본값 — 앱은 main.dart 에서 PrefsThemeStore 를 넘김)
class MemoryThemeStore implements ThemeStore {
  MemoryThemeStore([this.saved]);
  ThemeChoice? saved;

  @override
  Future<ThemeChoice?> load() async => saved;

  @override
  Future<void> save(ThemeChoice choice) async => saved = choice;
}
