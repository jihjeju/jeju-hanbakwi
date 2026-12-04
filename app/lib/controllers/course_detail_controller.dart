import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/course.dart';
import 'offline_controller.dart';
import 'safe_notifier.dart';

/// 코스 상세 화면의 상태: 코스(길·높이 포함) + 같은 오름의 다른 코스 + 높이 그래프에서 가리킨 거리.
class CourseDetailController extends ChangeNotifier with SafeNotifier {
  CourseDetailController({required this.api, required this.courseId, this.offline});

  final ApiClient api;
  final int courseId;

  /// 오프라인 저장본 (없으면 서버에서만 받음)
  final OfflineController? offline;

  /// 서버에 닿지 못해 저장본으로 열었으면 그 저장한 때. 서버에서 받았으면 null
  DateTime? offlineSavedAt;

  Course? course;
  List<CourseSummary> others = [];
  bool loading = true;
  bool notFound = false;
  String? error;

  /// 높이 그래프에서 손가락·마우스로 가리킨 지점(출발부터 m). 없으면 null → 지도에 점 없음
  double? hoverM;

  Future<void> load() async {
    loading = true;
    error = null;
    notFound = false;
    offlineSavedAt = null;
    notifyListeners();
    try {
      final c = await api.getCourse(courseId);
      if (isDisposed) return;
      course = c;
      loading = false;
      notifyListeners();
      // 같은 오름의 다른 코스(실패해도 이 부분만 비움)
      try {
        final list = await api.getCourses(sort: 'short', oreumId: c.oreumId, size: 6);
        if (isDisposed) return;
        others = list.items.where((o) => o.id != c.id).toList();
        notifyListeners();
      } on ApiException {
        others = [];
      }
    } on ApiException catch (e) {
      if (isDisposed) return;
      // 인터넷이 안 되면(오름 안 등) 저장해 둔 코스로 엶. 없는 코스(404)는 저장본이 있어도 없다고 알림
      if (!e.isNotFound && await _openSaved()) return;
      notFound = e.isNotFound;
      error = e.message;
      loading = false;
      notifyListeners();
    }
  }

  Future<bool> _openSaved() async {
    final o = offline;
    if (o == null) return false;
    await o.load();
    final saved = o.entry(courseId);
    if (isDisposed || saved == null) return false;
    course = saved.course;
    offlineSavedAt = saved.savedAt;
    others = [];
    loading = false;
    notifyListeners();
    return true;
  }

  void hover(double? meters) {
    if (hoverM == meters) return;
    hoverM = meters;
    notifyListeners();
  }
}
