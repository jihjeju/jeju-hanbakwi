// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api/api_client.dart';
import 'app.dart';
import 'auth/auth_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // 한글 글꼴을 먼저 다 불러온 뒤 화면을 그립니다.
  // 글꼴이 늦게 오면 첫 화면의 칩·버튼 너비가 잘못 계산되어 글자가 잘립니다(웹 실행에서 발생).
  await _loadFonts();

  // 구글 로그인(후기 쓰기용) 준비. env.json 에 Supabase 설정이 없으면 로그인 없이 켜집니다.
  final auth = await createAuthService();

  // 서버 주소는 env.json 의 API_URL (config.dart). 로그인 토큰은 후기 쓰기·지우기 요청에만 붙입니다.
  // 처음 켰을 때는 인사 화면(비회원으로 시작 → 내 정보)을 한 번 보여 줍니다.
  runApp(JejuApp(api: ApiClient(), auth: auth, askWelcome: true));
}

Future<void> _loadFonts() async {
  final loader = FontLoader('Pretendard')
    ..addFont(rootBundle.load('assets/fonts/Pretendard-Regular.otf'))
    ..addFont(rootBundle.load('assets/fonts/Pretendard-Bold.otf'));
  await loader.load();
}
