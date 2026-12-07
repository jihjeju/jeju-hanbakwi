import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../brand.dart';
import '../config.dart';

/// 앱(안드로이드)이 구글 로그인 뒤 돌아올 딥링크 주소.
/// AndroidManifest.xml 의 intent-filter, Supabase 의 Redirect URLs 와 글자까지 같아야 합니다.
const String appLoginCallback = 'com.goldmagnet.jejuhanbakwi://login-callback';

/// 로그인 뒤 돌아올 주소. 웹(크롬 실행)은 지금 열린 주소의 origin, 앱은 딥링크.
/// 웹에서 비워 두면 Supabase 가 Site URL(Next.js 웹)로 보내 버리므로 꼭 넘깁니다.
String loginRedirectUrl({required bool isWeb, required Uri base}) => isWeb ? base.origin : appLoginCallback;

/// 프로필 화면·메뉴에 보일 로그인 한 줄. 화면 없이 테스트하려고 순수 함수로 뺌.
/// [enabled] 는 이 빌드에 Supabase 설정이 들어 있는지(없으면 "준비 중").
String loginStatusLine({required bool enabled, required bool loggedIn, required String label}) {
  if (loggedIn) return '로그인: $label';
  return enabled ? LoginText.canSignIn : LoginText.soon;
}

/// 로그인 상태를 들고 있는 곳. Supabase 는 "누가 후기를 썼는지" 확인하는 구글 로그인에만 씁니다.
/// (후기 읽기·쓰기는 전부 api 서버를 거치고, 여기서 얻은 토큰을 Authorization 헤더에 실어 보냅니다.)
///
/// - [googleEnabled]: env.json 에 SUPABASE_URL·SUPABASE_ANON_KEY 가 있어 Supabase 를 준비했는지
/// - [devToken]: env.json 의 DEV_LOGIN_TOKEN. 로컬 api 가 가짜 사용자로 받아 주는 토큰이라
///   진짜 구글 로그인이 안 되는 로컬·에뮬레이터에서도 후기 쓰기를 확인할 수 있습니다.
class AuthService extends ChangeNotifier {
  AuthService({this.googleEnabled = false, this.devToken = ''});

  /// 설정 값이 하나도 없는 상태(테스트나 설정 전)
  AuthService.disabled() : googleEnabled = false, devToken = '';

  final bool googleEnabled;
  final String devToken;

  Session? _session;
  bool _devLoggedIn = false;
  StreamSubscription<AuthState>? _subscription;

  bool get canDevLogin => devToken.isNotEmpty;
  bool get loggedIn => accessToken != null;

  /// API 요청의 `Authorization: Bearer` 에 넣을 토큰 (로그인 안 했으면 null)
  String? get accessToken => _devLoggedIn ? devToken : _session?.accessToken;

  /// 화면에 보여 줄 "누구로 로그인했는지"
  String get label => _devLoggedIn ? '로컬 테스트 사용자' : (_session?.user.email ?? '');

  /// Supabase.initialize 가 끝난 뒤에 한 번 부릅니다.
  void start() {
    if (!googleEnabled) return;
    final auth = Supabase.instance.client.auth;
    _session = auth.currentSession;
    // 로그인(딥링크로 돌아옴)·로그아웃·토큰 갱신이 일어날 때마다 세션이 바뀝니다.
    _subscription = auth.onAuthStateChange.listen(
      (data) {
        _session = data.session;
        notifyListeners();
      },
      // 오프라인이면 토큰 갱신 실패가 이 스트림으로 옵니다. 다음 갱신 때 다시 시도되므로 넘깁니다.
      onError: (_) {},
    );
  }

  /// 구글 로그인: 브라우저가 열리고, 끝나면 딥링크로 앱에 돌아와 [start] 의 구독이 세션을 받습니다.
  /// 브라우저를 열지 못하면 false (화면이 안내 문구를 보여 줌).
  Future<bool> signInWithGoogle() async {
    if (!googleEnabled) return false;
    try {
      return await Supabase.instance.client.auth.signInWithOAuth(
        OAuthProvider.google,
        redirectTo: loginRedirectUrl(isWeb: kIsWeb, base: Uri.base),
      );
    } catch (_) {
      return false;
    }
  }

  /// 로컬 테스트 로그인 (DEV_LOGIN_TOKEN 이 있을 때만). 앱을 끄면 풀립니다.
  void signInDev() {
    if (!canDevLogin) return;
    _devLoggedIn = true;
    notifyListeners();
  }

  Future<void> signOut() async {
    if (_devLoggedIn) {
      _devLoggedIn = false;
      notifyListeners();
      return;
    }
    if (!googleEnabled) return;
    try {
      await Supabase.instance.client.auth.signOut();
    } catch (_) {
      // 오프라인이어도 이 휴대폰의 세션은 지워지고, 구독이 화면을 바꿉니다.
    }
  }

  @override
  void dispose() {
    _subscription?.cancel();
    super.dispose();
  }
}

/// main.dart 에서 한 번 부르는 준비 함수. 설정이 없거나 준비에 실패해도 앱은 로그인 없이 그대로 켜집니다.
Future<AuthService> createAuthService() async {
  var google = Config.hasSupabase;
  if (google) {
    try {
      // 이 패키지 버전은 anonKey 대신 publishableKey 라는 이름을 씁니다(같은 공개 키 자리).
      await Supabase.initialize(url: Config.supabaseUrl, publishableKey: Config.supabaseAnonKey);
    } catch (_) {
      google = false;
    }
  }
  return AuthService(googleEnabled: google, devToken: Config.devLoginToken)..start();
}
