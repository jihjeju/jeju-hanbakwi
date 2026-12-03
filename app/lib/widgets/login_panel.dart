// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../brand.dart';
import '../theme.dart';

/// 로그인 안 했을 때 보여 주는 칸.
/// - Supabase 설정이 있으면 "로그인하고 후기 쓰기"(구글), 없으면 "로그인 설정이 아직 없어요" 안내
/// - env.json 에 DEV_LOGIN_TOKEN 이 있을 때만 "로컬 테스트 로그인" (로컬 api 가 가짜 사용자로 받아 줌)
class LoginPanel extends StatelessWidget {
  const LoginPanel({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = AppScope.of(context).auth;
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        if (auth.googleEnabled)
          FilledButton.icon(
            onPressed: () async {
              final messenger = ScaffoldMessenger.of(context);
              final ok = await auth.signInWithGoogle();
              if (!ok) messenger.showSnackBar(const SnackBar(content: Text(LoginText.openFailed)));
            },
            icon: const Icon(Icons.login, size: 18),
            label: const Text(LoginText.google),
          )
        else
          const Text(LoginText.notConfigured, style: TextStyle(fontSize: 13, color: AppColors.muted)),
        if (auth.canDevLogin)
          OutlinedButton.icon(
            onPressed: auth.signInDev,
            icon: const Icon(Icons.bug_report_outlined, size: 18),
            label: const Text(LoginText.devLogin),
          ),
      ],
    );
  }
}
