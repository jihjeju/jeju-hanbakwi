import 'package:flutter/foundation.dart' show kIsWeb;

/// 실행할 때 `--dart-define-from-file=env.json` 으로 넣는 설정 값을 한곳에서 읽습니다.
/// 값이 없으면 기본값이 됩니다. (비밀 키는 앱에 넣지 않습니다 — 서버 api/.env 에만)
class Config {
  static const String _apiUrl = String.fromEnvironment('API_URL');

  /// API 서버 주소. 고르는 규칙은 아래 [resolveApiUrl] 에 있습니다.
  static String get apiUrl => resolveApiUrl(_apiUrl, isWeb: kIsWeb);

  /// 공유하기에 넣을 웹 주소 (카카오톡에서 누르면 웹의 코스 상세가 열림). env.json 의 WEB_URL 로 바꿀 수 있음.
  /// 내 Vercel 계정(jeju10)에 배포하는 -six 주소. -mu(jeju ax 팀)는 내 계정이 아니라 2026-12-07 에 되돌림
  static const String webUrl = String.fromEnvironment('WEB_URL', defaultValue: 'https://jeju-oreum-web-six.vercel.app');

  /// 구글 로그인(Supabase)에 쓰는 공개 주소·공개 키. 둘 다 env.json 에만 적습니다(코드·git 에 적지 않음).
  static const String supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const String supabaseAnonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

  /// 로그인 설정이 채워져 있는지. false 면 로그인 버튼 대신 "로그인 설정이 아직 없어요" 안내
  static bool get hasSupabase => supabaseUrl.isNotEmpty && supabaseAnonKey.isNotEmpty;

  /// 로컬 확인용 가짜 로그인 토큰(로컬 api 가 받아 주는 값). 있을 때만 "로컬 테스트 로그인" 버튼이 보임.
  /// 배포용 env.json 에는 넣지 않습니다.
  static const String devLoginToken = String.fromEnvironment('DEV_LOGIN_TOKEN');

  /// 브이월드 항공사진 인증키 (달리기 내비 보기 바탕). 타일 주소에 실려 휴대폰에서 바로 부르는 공개용 키라 앱에 넣지만,
  /// 값은 env.json 에만 적습니다(코드·git 에 적지 않음). 없으면 그림 지도
  static const String vworldKey = String.fromEnvironment('VWORLD_KEY');
}

/// 에뮬레이터 안에서 "내 PC" 를 가리키는 특별한 주소. 에뮬레이터 밖(크롬 등)에서는 닿지 않습니다.
const String emulatorHost = '10.0.2.2';

/// `env.json` 의 `API_URL` 과 실행 환경으로 실제로 부를 서버 주소를 고릅니다.
///
/// - 비어 있으면: 크롬(웹)은 `http://localhost:8000`, 에뮬레이터는 `http://10.0.2.2:8000`
/// - 크롬인데 `10.0.2.2` 가 적혀 있으면: `localhost` 로 바꿉니다.
///   (에뮬레이터용으로 적어 둔 env.json 으로 크롬을 켜도 연결되게 하려는 것)
/// - 그 밖의 주소(배포 주소, 실제 폰용 PC IP 등)는 적힌 그대로 씁니다.
String resolveApiUrl(String defined, {required bool isWeb}) {
  var url = defined.trim();
  while (url.endsWith('/')) {
    url = url.substring(0, url.length - 1);
  }
  if (url.isEmpty) {
    return isWeb ? 'http://localhost:8000' : 'http://$emulatorHost:8000';
  }
  if (isWeb) {
    final uri = Uri.tryParse(url);
    if (uri != null && uri.host == emulatorHost) {
      return uri.replace(host: 'localhost').toString();
    }
  }
  return url;
}
