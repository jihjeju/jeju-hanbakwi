// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import 'api/api_client.dart';
import 'auth/auth_service.dart';
import 'app_scope.dart';
import 'brand.dart';
import 'controllers/course_marks_controller.dart';
import 'controllers/offline_controller.dart';
import 'controllers/profile_controller.dart';
import 'controllers/theme_controller.dart';
import 'course_marks.dart';
import 'locate.dart';
import 'offline.dart';
import 'profile.dart';
import 'search_history.dart';
import 'screens/home_shell.dart';
import 'theme.dart';
import 'theme_mode.dart';

/// 앱의 뿌리. api·저장소·공유를 밖에서 받으므로 테스트에서 가짜를 넣을 수 있습니다.
class JejuApp extends StatefulWidget {
  const JejuApp({super.key, required this.api, this.history, this.marksStore, this.profileStore, this.offline, this.shareFn, this.shareFileFn, this.locateFn, this.auth, this.theme, this.askWelcome = false});
  final ApiClient api;

  /// 로그인 상태 (없으면 로그인 없는 상태 — 테스트 기본)
  final AuthService? auth;

  /// 없으면 휴대폰에 저장(shared_preferences)
  final SearchHistoryStore? history;

  /// 즐겨찾기·완주한 코스 저장소 (없으면 휴대폰에 저장)
  final CourseMarksStore? marksStore;

  /// 공유하기 (없으면 휴대폰 공유창)
  final Future<void> Function(String text, String subject)? shareFn;

  /// 파일 공유 — GPX 내보내기 (없으면 휴대폰 공유창)
  final Future<void> Function(String fileName, String content)? shareFileFn;

  /// 내 위치 찾기 — 아트런 (없으면 휴대폰 위치)
  final LocateFn? locateFn;

  /// 내 정보 저장소 (없으면 휴대폰에 저장)
  final ProfileStore? profileStore;

  /// 오프라인 저장본 (없으면 메모리에만 — 테스트 기본. 앱은 main.dart 에서 저장 목록을 먼저 불러와 넘김)
  final OfflineController? offline;

  /// 다크 모드 상태 (없으면 메모리에만 — 테스트 기본. 앱은 main.dart 에서 저장해 둔 선택을 불러와 넘김)
  final ThemeController? theme;

  /// 처음 켰을 때 인사 화면(로그인/비회원 → 내 정보)을 보여 줄지. 앱(main.dart)은 true, 테스트는 바로 첫 화면.
  final bool askWelcome;

  @override
  State<JejuApp> createState() => _JejuAppState();
}

class _JejuAppState extends State<JejuApp> with WidgetsBindingObserver {
  late final SearchHistoryStore _history = widget.history ?? PrefsSearchHistoryStore();
  // 즐겨찾기·완주한 코스는 앱 전체가 하나를 함께 씀 — 앱을 켤 때 저장해 둔 표시를 불러옴
  late final CourseMarksController _marks = CourseMarksController(store: widget.marksStore ?? PrefsCourseMarksStore())..load();
  // 내 정보도 앱 전체가 하나를 함께 씀 — 켤 때 저장해 둔 값과 "처음 인사를 봤는지"를 불러옴
  late final AuthService _auth = widget.auth ?? AuthService.disabled();
  late final ProfileController _profile = ProfileController(store: widget.profileStore ?? PrefsProfileStore())..load();
  // 오프라인 저장본도 앱 전체가 하나를 함께 씀
  late final OfflineController _offline = widget.offline ?? (OfflineController(api: widget.api, store: MemoryOfflineStore())..load());

  // 다크 모드: 고른 것 + 휴대폰 밝기 설정
  late final ThemeController _theme = widget.theme ?? ThemeController(store: MemoryThemeStore());

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _theme.setSystem(WidgetsBinding.instance.platformDispatcher.platformBrightness);
    AppColors.useDark(_theme.dark);
    _theme.addListener(_onTheme);
  }

  /// 휴대폰의 밝기 설정이 바뀜 (고른 적 없으면 따라감)
  @override
  void didChangePlatformBrightness() => _theme.setSystem(WidgetsBinding.instance.platformDispatcher.platformBrightness);

  /// 밝게 ↔ 어둡게가 바뀌면 AppColors 를 바꾸고 화면 전체를 다시 그림.
  /// 화면들은 Theme 대신 AppColors.ink 처럼 색을 바로 읽어서(웹 var(--color-ink) 처럼), 모든 위젯을 다시 그려야 새 색이 들어갑니다.
  void _onTheme() {
    if (AppColors.isDark == _theme.dark) return;
    AppColors.useDark(_theme.dark);
    void redraw(Element e) {
      e.markNeedsBuild();
      e.renderObject?.markNeedsPaint(); // 지도 번호·코스 그림처럼 직접 그리는 그림도 새 색으로
      e.visitChildren(redraw);
    }

    (context as Element).visitChildren(redraw);
    setState(() {});
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _theme.removeListener(_onTheme);
    if (widget.theme == null) _theme.dispose();
    AppColors.useDark(false); // 다음에 뜨는 앱(테스트)은 밝게부터
    _marks.dispose();
    _profile.dispose();
    if (widget.offline == null) _offline.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AppScope(
      api: widget.api,
      history: _history,
      marks: _marks,
      profile: _profile,
      auth: _auth,
      theme: _theme,
      offline: _offline,
      shareFn: widget.shareFn,
      shareFileFn: widget.shareFileFn,
      locateFn: widget.locateFn,
      child: MaterialApp(
        title: Brand.name,
        debugShowCheckedModeBanner: false,
        theme: buildTheme(), // 지금 밝기(AppColors.isDark)에 맞춘 테마
        themeAnimationDuration: Duration.zero, // AppColors 는 바로 바뀌므로 테마도 바로 (반쯤 섞인 색이 보이지 않게)
        home: HomeShell(askWelcome: widget.askWelcome),
      ),
    );
  }
}
