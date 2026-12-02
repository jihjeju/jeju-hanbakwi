// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import 'api/api_client.dart';
import 'app_scope.dart';
import 'brand.dart';
import 'controllers/course_marks_controller.dart';
import 'course_marks.dart';
import 'search_history.dart';
import 'screens/home_shell.dart';
import 'screens/splash_screen.dart';
import 'widgets/running_indicator.dart';
import 'theme.dart';

/// 앱의 뿌리. api·저장소·공유를 밖에서 받으므로 테스트에서 가짜를 넣을 수 있습니다.
class JejuApp extends StatefulWidget {
  const JejuApp({super.key, required this.api, this.history, this.marksStore, this.shareFn, this.showSplash = false});
  final ApiClient api;

  /// 켤 때 첫 화면(로고 + 계단 오르는 "제주오름")을 보여 줄지. 앱(main.dart)은 true, 테스트는 바로 첫 화면.
  final bool showSplash;

  /// 없으면 휴대폰에 저장(shared_preferences)
  final SearchHistoryStore? history;

  /// 즐겨찾기·완주한 코스 저장소 (없으면 휴대폰에 저장)
  final CourseMarksStore? marksStore;

  /// 공유하기 (없으면 휴대폰 공유창)
  final Future<void> Function(String text, String subject)? shareFn;

  @override
  State<JejuApp> createState() => _JejuAppState();
}

class _JejuAppState extends State<JejuApp> {
  late final SearchHistoryStore _history = widget.history ?? PrefsSearchHistoryStore();
  // 즐겨찾기·완주한 코스는 앱 전체가 하나를 함께 씀 — 앱을 켤 때 저장해 둔 표시를 불러옴
  late final CourseMarksController _marks = CourseMarksController(store: widget.marksStore ?? PrefsCourseMarksStore())..load();

  @override
  void dispose() {
    _marks.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AppScope(
      api: widget.api,
      history: _history,
      marks: _marks,
      shareFn: widget.shareFn,
      child: MaterialApp(
        title: Brand.name,
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        home: widget.showSplash ? const SplashScreen(next: HomeShell()) : const HomeShell(),
        // 모든 화면 위에 겹쳐: 서버를 기다리는 동안 오른쪽 아래(아래 탭 위)에 검정 달리는 사람
        builder: (context, child) => Stack(
          children: [
            ?child,
            Positioned(
              right: 16,
              bottom: MediaQuery.paddingOf(context).bottom + 92,
              child: RunningIndicator(pending: ApiClient.pending),
            ),
          ],
        ),
      ),
    );
  }
}
