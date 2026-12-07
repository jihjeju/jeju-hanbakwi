// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../auth/auth_service.dart';
import '../brand.dart';
import '../profile.dart';
import '../theme.dart';
import '../widgets/jeju_avatar.dart';
import '../widgets/profile_form.dart';
import '../widgets/theme_switch.dart';

/// 내 프로필 (오른쪽 위 동그란 버튼 → 말풍선 메뉴 "프로필 수정" → 이 화면): 내 정보 보기 + "프로필 고치기". 웹의 프로필 창과 같은 내용.
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key, this.editing = false});

  /// 처음부터 고치기 모양으로 (프로필 메뉴의 "프로필 수정")
  final bool editing;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  late bool _editing = widget.editing;

  @override
  Widget build(BuildContext context) {
    final scope = AppScope.of(context);
    final c = scope.profile, auth = scope.auth;
    return Scaffold(
      appBar: AppBar(title: const Text('내 프로필')),
      body: ListenableBuilder(
        listenable: Listenable.merge([c, auth]),
        builder: (context, _) {
          final p = c.profile;
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
            children: [
              Row(
                children: [
                  // 프로필 그림: "프로필 고치기"에서 기본 + 제주 그림 11개 중 고름
                  JejuAvatar(avatar: p.avatar, size: 60),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text.rich(TextSpan(text: auth.loggedIn ? LoginText.member : LoginText.guest, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700), children: [
                          if (p.avatar != null) TextSpan(text: '  ${avatarLabel(p.avatar)}', style: TextStyle(fontSize: 12, color: AppColors.primary)),
                        ])),
                        Text(
                          loginStatusLine(enabled: auth.googleEnabled, loggedIn: auth.loggedIn, label: auth.label),
                          style: TextStyle(fontSize: 12, color: AppColors.muted),
                        ),
                        // 로그인 버튼은 설정이 있는 빌드에서만, 로그아웃은 로그인했을 때만
                        if (auth.loggedIn)
                          TextButton.icon(onPressed: auth.signOut, icon: const Icon(Icons.logout, size: 16), label: const Text(LoginText.signOut))
                        else if (auth.googleEnabled)
                          TextButton.icon(
                            onPressed: () async {
                              final messenger = ScaffoldMessenger.of(context);
                              final ok = await auth.signInWithGoogle();
                              if (!ok) messenger.showSnackBar(const SnackBar(content: Text(LoginText.openFailed)));
                            },
                            icon: const Icon(Icons.login, size: 16),
                            label: const Text(LoginText.signIn),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              if (_editing)
                ProfileForm(
                  initial: p,
                  onSave: (np) {
                    c.save(np);
                    setState(() => _editing = false);
                  },
                )
              else ...[
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  childAspectRatio: 2.6,
                  mainAxisSpacing: 8,
                  crossAxisSpacing: 8,
                  children: [
                    for (final (k, v) in [
                      ('몸무게', '${p.weightKg % 1 == 0 ? p.weightKg.round() : p.weightKg}kg'),
                      ('평소 페이스', '${formatPace(p.paceSec)} /km'),
                      ('러닝 수준', levelLabels[p.level]!.$1),
                      ('좋아하는 거리', bandChoices.firstWhere((b) => b.$1 == p.band).$2),
                      ('성별', genderLabels[p.gender]!),
                      ('나이', p.age == null ? '선택 안 함' : '${p.age}세'),
                    ])
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        decoration: BoxDecoration(border: Border.all(color: AppColors.line), borderRadius: BorderRadius.circular(AppRadius.card)),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(k, style: TextStyle(fontSize: 12, color: AppColors.muted)),
                            Text(v, style: const TextStyle(fontWeight: FontWeight.w700)),
                          ],
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                // 다크 모드 (위쪽 줄 해·달 스위치와 같은 것)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(border: Border.all(color: AppColors.line), borderRadius: BorderRadius.circular(AppRadius.card)),
                  child: const Row(
                    children: [
                      Expanded(child: Text('다크 모드', style: TextStyle(fontWeight: FontWeight.w700))),
                      ThemeSwitch(),
                    ],
                  ),
                ),
                if (!c.saved) ...[
                  const SizedBox(height: 8),
                  Text("아직 기본값(65kg · 6'30\")으로 계산하고 있어요.", style: TextStyle(fontSize: 12, color: AppColors.muted)),
                ],
                const SizedBox(height: 16),
                Align(alignment: Alignment.centerLeft, child: FilledButton(onPressed: () => setState(() => _editing = true), child: const Text('프로필 고치기'))),
              ],
            ],
          );
        },
      ),
    );
  }
}
