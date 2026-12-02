import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/course.dart';
import 'course_marks_controller.dart';
import 'safe_notifier.dart';

/// 내 코스 탭: 즐겨찾기·뛰어본 코스의 번호로 서버에서 그 코스들만 받아 옵니다(`/courses?ids=`).
/// 표시가 바뀌면(♥ 를 누르거나 뺌) 다시 받아 옵니다. 웹의 /mine 과 같은 내용입니다.
class MyCoursesController extends ChangeNotifier with SafeNotifier {
  MyCoursesController({required this.api, required this.marks}) {
    marks.addListener(_onMarks);
  }

  final ApiClient api;
  final CourseMarksController marks;

  Map<int, CourseSummary> _byId = {};
  bool loading = false;
  String? error;
  int _requestId = 0;

  List<CourseSummary> get favItems => [for (final id in marks.fav) ?_byId[id]];
  List<CourseSummary> get ranItems => [for (final id in marks.ran) ?_byId[id]];

  void _onMarks() {
    // 아직 받아 오지 않은 코스가 생겼을 때만 서버를 부르고, 뺀 것은 화면에서 바로 빠짐
    final missing = [...marks.fav, ...marks.ran].any((id) => !_byId.containsKey(id));
    missing ? load() : notifyListeners();
  }

  Future<void> load() async {
    final ids = {...marks.fav, ...marks.ran}.toList();
    if (ids.isEmpty) {
      _byId = {};
      error = null;
      notifyListeners();
      return;
    }
    final id = ++_requestId;
    loading = true;
    error = null;
    notifyListeners();
    try {
      final list = await api.getCourses(ids: ids, size: ids.length.clamp(1, 200));
      if (isDisposed || id != _requestId) return;
      _byId = {for (final c in list.items) c.id: c};
    } on ApiException catch (e) {
      if (isDisposed || id != _requestId) return;
      error = e.message;
    }
    loading = false;
    notifyListeners();
  }

  @override
  void dispose() {
    marks.removeListener(_onMarks);
    super.dispose();
  }
}
