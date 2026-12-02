import 'package:flutter/foundation.dart';

import '../course_marks.dart';
import 'safe_notifier.dart';

/// 즐겨찾기(♥)·완주한 코스(✓) 상태. 앱 전체가 하나를 함께 씁니다(AppScope.marks).
/// 누르면 화면이 바로 바뀌고, 휴대폰 저장은 뒤에서 합니다.
class CourseMarksController extends ChangeNotifier with SafeNotifier {
  CourseMarksController({required this.store});

  final CourseMarksStore store;
  Marks _marks = emptyMarks;

  List<int> get fav => _marks.fav;
  List<int> get ran => _marks.ran;
  bool isFav(int id) => _marks.fav.contains(id);
  bool isRan(int id) => _marks.ran.contains(id);

  /// 앱을 켤 때 저장해 둔 표시를 불러옴
  Future<void> load() async {
    final saved = await store.load();
    if (isDisposed) return;
    _marks = saved;
    notifyListeners();
  }

  void toggleFav(int id) => _set((fav: toggleId(_marks.fav, id), ran: _marks.ran));
  void toggleRan(int id) => _set((fav: _marks.fav, ran: toggleId(_marks.ran, id)));

  void _set(Marks next) {
    _marks = next;
    notifyListeners();
    store.save(next); // 기다리지 않음: 저장이 늦어도 화면은 바로 바뀜
  }
}
