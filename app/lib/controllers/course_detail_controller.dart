import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../models/course.dart';
import 'safe_notifier.dart';

/// 코스 상세 화면의 상태: 코스(길·높이 포함) + 같은 오름의 다른 코스 + 높이 그래프에서 가리킨 거리.
class CourseDetailController extends ChangeNotifier with SafeNotifier {
  CourseDetailController({required this.api, required this.courseId});

  final ApiClient api;
  final int courseId;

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
      notFound = e.isNotFound;
      error = e.message;
      loading = false;
      notifyListeners();
    }
  }

  void hover(double? meters) {
    if (hoverM == meters) return;
    hoverM = meters;
    notifyListeners();
  }
}
