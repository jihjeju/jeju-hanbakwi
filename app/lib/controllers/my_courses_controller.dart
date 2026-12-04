import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/course.dart';
import 'course_marks_controller.dart';
import 'offline_controller.dart';
import 'safe_notifier.dart';

/// 내 코스 탭: 즐겨찾기·완주한 코스의 번호로 서버에서 그 코스들만 받아 옵니다(`/courses?ids=`).
/// 표시가 바뀌면(♥ 를 누르거나 뺌) 다시 받아 옵니다. 웹의 /mine 과 같은 내용입니다.
class MyCoursesController extends ChangeNotifier with SafeNotifier {
  MyCoursesController({required this.api, required this.marks, this.offline}) {
    marks.addListener(_onMarks);
  }

  final ApiClient api;
  final CourseMarksController marks;

  /// 서버에 닿지 못할 때(오름 안 등) 오프라인 저장본으로 즐겨찾기·완주 코스를 채움
  final OfflineController? offline;

  Map<int, CourseSummary> _byId = {};
  bool loading = false;
  String? error;
  int _requestId = 0;

  List<CourseSummary> get favItems => [for (final id in marks.fav) ?_find(id)];
  List<CourseSummary> get ranItems => [for (final id in marks.ran) ?_find(id)];

  /// 오프라인 저장한 코스 (최근 저장 순)
  List<CourseSummary> get savedItems => [for (final e in offline?.entries ?? const []) e.course];

  CourseSummary? _find(int id) => _byId[id] ?? offline?.entry(id)?.course;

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
