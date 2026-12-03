// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../config.dart';
import '../course_marks.dart';
import '../format.dart';
import '../profile.dart';
import '../screens/profile_screen.dart';
import '../theme.dart';
import 'home_button.dart';
import 'jeju_avatar.dart';
import 'profile_menu.dart';

/// 화면 오른쪽 위 동그란 프로필 버튼 → 말풍선 메뉴(widgets/profile_menu.dart). 고른 제주 그림(없으면 사람 모양), 내 정보를 저장했으면 초록 테두리.
class ProfileButton extends StatelessWidget {
  const ProfileButton({super.key});

  /// 메뉴를 닫은 뒤 고른 곳으로. 탭 바꾸기는 이 버튼(탭 화면 안)에서 알림을 보내야 HomeShell 에 닿음
  Future<void> _openMenu(BuildContext context, BuildContext anchor) async {
    final a = await showProfileMenu(anchor);
    if (a == null || !context.mounted) return;
    switch (a) {
      case ProfileMenuAction.mine:
        GoTabNotification(3).dispatch(context); // 아래 탭 4번째 "내 코스"
      case ProfileMenuAction.recommend:
        GoTabNotification(0, recommend: true).dispatch(context);
      case ProfileMenuAction.about:
        GoTabNotification(4).dispatch(context); // 아래 탭 5번째 "기준 안내"
      case ProfileMenuAction.edit:
        await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ProfileScreen(editing: true)));
      case ProfileMenuAction.share:
        final s = siteShareText(Config.webUrl);
        await AppScope.of(context).share(s.text, s.subject);
    }
  }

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
            // Builder: 말풍선 꼬리가 바깥 여백이 아닌 동그라미 가운데를 가리키게, 동그라미 자리를 잼
            child: Builder(
              builder: (anchor) => InkWell(
                customBorder: const CircleBorder(),
                onTap: () => _openMenu(context, anchor),
                child: Container(
                  padding: const EdgeInsets.all(1.5),
                  decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: c.saved ? AppColors.primary : AppColors.line, width: 2)),
                  child: JejuAvatar(avatar: c.profile.avatar, size: 30),
                ),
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
