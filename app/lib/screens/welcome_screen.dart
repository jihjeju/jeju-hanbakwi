// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../auth/auth_service.dart';
import '../brand.dart';
import '../theme.dart';
import '../widgets/profile_form.dart';

/// 처음 켰을 때 한 번 보이는 화면 (웹 WelcomeDialog 와 같음):
/// ① 구글로 계속하기(이 빌드에 Supabase 설정이 있을 때만, 없으면 "준비 중") 또는 비회원으로 시작
/// ② 내 정보 입력(건너뛸 수 있음). 끝나면 HomeShell 이 탭 화면을 보여 줌.
/// 구글은 브라우저에서 로그인하고 딥링크로 돌아오므로, 로그인 상태가 바뀌면 ②로 넘어감.
class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});

  @override
  State<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends State<WelcomeScreen> {
  bool _profileStep = false;

  @override
  Widget build(BuildContext context) {
    final scope = AppScope.of(context);
    final profile = scope.profile, auth = scope.auth;
    return ListenableBuilder(
      listenable: auth,
      builder: (context, _) {
        final step2 = _profileStep || auth.loggedIn;
        return Scaffold(
      backgroundColor: AppColors.surface,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 32, 24, 32),
          children: [
            Icon(Icons.terrain, size: 56, color: AppColors.primary),
            const SizedBox(height: 12),
            Text(
              step2 ? '나에게 맞춰 계산할게요' : '${Brand.name}에 오신 걸 환영해요',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
            ),
            if (auth.loggedIn) ...[
              const SizedBox(height: 6),
              Text(
                loginStatusLine(enabled: auth.googleEnabled, loggedIn: true, label: auth.label),
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.primary, fontWeight: FontWeight.w600),
              ),
            ],
            const SizedBox(height: 8),
            Text(
              '몸무게와 페이스를 알려 주시면 코스마다 내 예상 시간과 칼로리를 보여 드려요.',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppColors.muted),
            ),
            const SizedBox(height: 28),
            if (!step2) ...[
              if (auth.googleEnabled)
                OutlinedButton.icon(
                  onPressed: () async {
                    final messenger = ScaffoldMessenger.of(context);
                    final ok = await auth.signInWithGoogle();
                    if (!ok) messenger.showSnackBar(const SnackBar(content: Text(LoginText.openFailed)));
                  },
                  icon: const Icon(Icons.login, size: 18),
                  label: const Text(LoginText.welcomeGoogle),
                )
              else
                const OutlinedButton(onPressed: null, child: Text(LoginText.welcomeGoogleSoon)),
              const SizedBox(height: 10),
              FilledButton(onPressed: () => setState(() => _profileStep = true), child: const Text('비회원으로 시작')),
            ] else
              ProfileForm(
                initial: profile.profile,
                saveLabel: '저장하고 시작',
                onSave: (p) {
                  profile.save(p);
                  profile.markWelcomed();
                },
                onSkip: profile.markWelcomed,
              ),
          ],
        ),
      ),
    );
      },
    );
  }
}
