import 'package:flutter/foundation.dart';

import '../profile.dart';
import 'safe_notifier.dart';

/// 내 정보 상태. 앱 전체가 하나를 함께 씁니다(AppScope.profile). 바꾸면 화면이 바로 바뀌고 저장은 뒤에서.
class ProfileController extends ChangeNotifier with SafeNotifier {
  ProfileController({required this.store});

  final ProfileStore store;
  Profile profile = defaultProfile;
  bool saved = false; // 한 번이라도 저장했는지 (맞춤 추천 칩을 보일지)
  bool welcomed = false; // 처음 인사(로그인/비회원)를 봤는지
  bool loaded = false;

  Future<void> load() async {
    final s = await store.load();
    if (isDisposed) return;
    profile = s.profile;
    saved = s.saved;
    welcomed = s.welcomed;
    loaded = true;
    notifyListeners();
  }

  void save(Profile p) {
    profile = p;
    saved = true;
    notifyListeners();
    store.save(p);
  }

  void markWelcomed() {
    welcomed = true;
    notifyListeners();
    store.markWelcomed();
  }
}
