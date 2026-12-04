import 'package:flutter/foundation.dart';

import '../theme_mode.dart';
import 'safe_notifier.dart';

/// 다크 모드 상태. 앱 전체가 하나를 함께 씁니다(AppScope.theme). 해·달 스위치로 바꾸고, 고른 적 없으면 밝게.
class ThemeController extends ChangeNotifier with SafeNotifier {
  ThemeController({required this.store});

  final ThemeStore store;
  ThemeChoice? saved; // 고른 것 (null = 밝게)

  /// 지금 어두운 화면인지
  bool get dark => resolveDark(saved);

  /// 저장해 둔 선택 불러오기. 앱은 첫 화면을 그리기 전에 기다려서(main.dart) 밝은 화면이 깜빡이지 않게 합니다.
  Future<void> load() async {
    final s = await store.load();
    if (isDisposed) return;
    saved = s;
    notifyListeners();
  }

  /// 해·달 스위치
  void setDark(bool value) {
    saved = value ? ThemeChoice.dark : ThemeChoice.light;
    notifyListeners();
    store.save(saved!);
  }
}
