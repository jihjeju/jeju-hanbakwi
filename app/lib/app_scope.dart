// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import 'dart:convert';
import 'dart:typed_data';

import 'package:share_plus/share_plus.dart';

import 'api/api_client.dart';
import 'auth/auth_service.dart';
import 'controllers/course_marks_controller.dart';
import 'controllers/offline_controller.dart';
import 'controllers/profile_controller.dart';
import 'controllers/theme_controller.dart';
import 'locate.dart';
import 'search_history.dart';
import 'watch_reader.dart';

/// 화면 어디서든 서버 클라이언트(api)를 꺼내 쓰게 해 주는 통로.
/// (provider 같은 패키지 없이 Flutter 기본 InheritedWidget 만 씁니다.)
class AppScope extends InheritedWidget {
  const AppScope({
    super.key,
    required this.api,
    required this.history,
    required this.marks,
    required this.profile,
    required this.auth,
    this.theme,
    this.offline,
    this.watch,
    this.shareFn,
    this.shareFileFn,
    this.locateFn,
    required super.child,
  });

  final ApiClient api;

  /// 최근 검색어 저장소 (앱은 휴대폰에 저장, 테스트는 메모리)
  final SearchHistoryStore history;

  /// 즐겨찾기·완주한 코스 (앱 전체가 하나를 함께 씀)
  final CourseMarksController marks;

  /// 내 정보(몸무게·페이스 등 — 예상 시간·칼로리·맞춤 추천)
  final ProfileController profile;

  /// 구글 로그인 상태 (후기 쓰기에 필요). 설정이 없으면 로그인 없이 동작
  final AuthService auth;

  /// 다크 모드 (해·달 스위치). 없으면 스위치를 숨김(화면 하나만 띄우는 테스트)
  final ThemeController? theme;

  /// 오프라인 저장한 코스·지도 타일. 없으면 저장 버튼을 숨김(화면 하나만 띄우는 테스트)
  final OfflineController? offline;

  /// 워치 기록 읽기(Health Connect). 없으면 내 코스의 "워치 기록" 칸을 숨김(테스트 기본)
  final WatchReader? watch;

  /// 파일 공유(GPX 내보내기). 없으면 휴대폰 공유창에 파일을 넘김. 테스트에서는 기록만 하는 가짜를 넣음
  final Future<void> Function(String fileName, String content)? shareFileFn;

  Future<void> shareFile(String fileName, String content) async {
    if (shareFileFn != null) return shareFileFn!(fileName, content);
    final bytes = Uint8List.fromList(utf8.encode(content));
    await SharePlus.instance.share(ShareParams(files: [XFile.fromData(bytes, mimeType: 'application/gpx+xml', name: fileName)], fileNameOverrides: [fileName]));
  }

  /// 공유하기 (없으면 휴대폰 공유창 — 카카오톡 등). 테스트에서는 기록만 하는 가짜를 넣음
  final Future<void> Function(String text, String subject)? shareFn;

  Future<void> share(String text, String subject) async {
    if (shareFn != null) return shareFn!(text, subject);
    await SharePlus.instance.share(ShareParams(text: text, subject: subject));
  }

  /// 내 위치 찾기 (없으면 휴대폰 위치). 테스트에서는 가짜를 넣음
  final LocateFn? locateFn;

  Future<Position> locate() => (locateFn ?? deviceLocate)();

  static AppScope of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope 가 위젯 트리에 없어요.');
    return scope!;
  }

  /// 위에 AppScope 가 없을 수도 있는 곳(지도 위젯만 띄우는 테스트)에서 씀
  static AppScope? maybeOf(BuildContext context) => context.dependOnInheritedWidgetOfExactType<AppScope>();

  @override
  bool updateShouldNotify(AppScope oldWidget) =>
      api != oldWidget.api ||
      history != oldWidget.history ||
      marks != oldWidget.marks ||
      profile != oldWidget.profile ||
      auth != oldWidget.auth ||
      theme != oldWidget.theme ||
      offline != oldWidget.offline ||
      watch != oldWidget.watch ||
      shareFn != oldWidget.shareFn ||
      shareFileFn != oldWidget.shareFileFn ||
      locateFn != oldWidget.locateFn;
}
