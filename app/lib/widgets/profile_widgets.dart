// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../format.dart';
import '../profile.dart';
import '../screens/profile_screen.dart';
import '../theme.dart';

/// 화면 오른쪽 위 동그란 프로필 버튼 → 내 프로필(보기·고치기). 내 정보를 저장했으면 초록으로 채움.
class ProfileButton extends StatelessWidget {
  const ProfileButton({super.key});

  @override
  Widget build(BuildContext context) {
    final c = AppScope.of(context).profile;
    return ListenableBuilder(
      listenable: c,
      builder: (context, _) => Padding(
        padding: const EdgeInsets.only(right: 12),
        child: Tooltip(
          message: '내 프로필',
          child: Semantics(
            button: true,
            label: '내 프로필',
            excludeSemantics: true,
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ProfileScreen())),
              child: CircleAvatar(
                radius: 17,
                backgroundColor: c.saved ? AppColors.primary : AppColors.primarySoft,
                child: Icon(Icons.person, size: 20, color: c.saved ? Colors.white : AppColors.primary),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// 내 페이스로 다시 계산한 예상 시간 글 (서버 값 대신)
class PersonalMinutesText extends StatelessWidget {
  const PersonalMinutesText({super.key, required this.distanceM, required this.ascentM, this.style});
  final int distanceM;
  final int ascentM;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final c = AppScope.of(context).profile;
    return ListenableBuilder(
      listenable: c,
      builder: (context, _) => Text(formatMinutes(personalMinutes(distanceM, ascentM, c.profile)), style: style),
    );
  }
}
