// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import 'api/api_client.dart';
import 'app_scope.dart';
import 'brand.dart';
import 'search_history.dart';
import 'screens/home_shell.dart';
import 'theme.dart';

/// 앱의 뿌리. api·최근 검색어 저장소를 밖에서 받으므로 테스트에서 가짜를 넣을 수 있습니다.
class JejuApp extends StatelessWidget {
  const JejuApp({super.key, required this.api, this.history});
  final ApiClient api;

  /// 없으면 휴대폰에 저장(shared_preferences)
  final SearchHistoryStore? history;

  @override
  Widget build(BuildContext context) {
    return AppScope(
      api: api,
      history: history ?? PrefsSearchHistoryStore(),
      child: MaterialApp(
        title: Brand.name,
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        home: const HomeShell(),
      ),
    );
  }
}
