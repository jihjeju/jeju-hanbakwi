import 'dart:math' as math;

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../auth/auth_service.dart';
import '../brand.dart';
import '../profile.dart';
import '../theme.dart';
import 'jeju_avatar.dart';
import 'theme_switch.dart';

/// 메뉴에서 고른 것 (실제 이동은 메뉴를 닫은 뒤 ProfileButton 이 함: 탭 바꾸기 알림은 탭 화면 안에서 보내야 닿아서)
enum ProfileMenuAction { mine, recommend, edit, about, share }

/// 프로필 버튼([anchor]) 바로 아래에 말풍선 메뉴를 띄움. 바깥을 누르거나 뒤로 가기로 닫힘(null).
Future<ProfileMenuAction?> showProfileMenu(BuildContext anchor) {
  final box = anchor.findRenderObject()! as RenderBox;
  final rect = box.localToGlobal(Offset.zero) & box.size;
  return showGeneralDialog<ProfileMenuAction>(
    context: anchor,
    barrierDismissible: true,
    barrierLabel: '메뉴 닫기',
    barrierColor: Colors.black26,
    transitionDuration: const Duration(milliseconds: 150),
    pageBuilder: (context, _, _) => _Popup(anchor: rect),
    transitionBuilder: (context, a, _, child) =>
        FadeTransition(opacity: a, child: child),
  );
}

class _Popup extends StatelessWidget {
  const _Popup({required this.anchor});
  final Rect anchor;

  @override
  Widget build(BuildContext context) {
    final screen = MediaQuery.sizeOf(context);
    final width = math.min(300.0, screen.width - 24); // 좁은 휴대폰에서도 양옆 12 씩 남김
    final right = math.max(
      12.0,
      screen.width - anchor.right,
    ); // 메뉴 오른쪽 끝을 버튼 오른쪽 끝에 맞춤
    final top = anchor.bottom + 8;
    // 꼬리 가운데가 버튼 가운데를 가리키게 (꼬리 12 → 반 6)
    final tailRight = (screen.width - anchor.center.dx - right - 6).clamp(
      10.0,
      width - 22,
    );
    return Stack(
      children: [
        Positioned(
          top: top,
          right: right,
          width: width,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Positioned(
                top: -6,
                right: tailRight,
                child: Transform.rotate(
                  angle: math.pi / 4,
                  child: Container(
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      border: Border.all(color: AppColors.line),
                    ),
                  ),
                ),
              ),
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: screen.height - top - 16,
                ),
                child: Material(
                  color: AppColors.surface,
                  elevation: 8,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppRadius.card),
                    side: BorderSide(color: AppColors.line),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: const SingleChildScrollView(
                    padding: EdgeInsets.all(8),
                    child: ProfileMenu(),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// 말풍선 메뉴 내용 (웹 ProfileMenu 와 같은 순서): 머리 → 내 코스 · 내 맞춤 추천 → 프로필 수정 · 친구에게 알려 주기 → 다크 모드 → 맨 아래 기준 안내
class ProfileMenu extends StatelessWidget {
  const ProfileMenu({super.key});

  @override
  Widget build(BuildContext context) {
    final scope = AppScope.of(context);
    final p = scope.profile.profile,
        saved = scope.profile.saved,
        marks = scope.marks;
    final rec = recommendedFilters(p);
    final recHint = [
      if (rec.band.isNotEmpty)
        bandChoices.firstWhere((b) => b.$1 == rec.band).$2,
      rec.difficulty,
    ].join(' · ');
    void pick(ProfileMenuAction a) => Navigator.of(context).pop(a);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        // 머리: 그림 · 비회원 · 내 정보 요약
        Padding(
          padding: const EdgeInsets.fromLTRB(10, 4, 10, 12),
          child: Row(
            children: [
              JejuAvatar(avatar: p.avatar, size: 48),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text.rich(
                      TextSpan(
                        text: scope.auth.loggedIn ? LoginText.member : ProfileMenuText.guest,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                        ),
                        children: [
                          if (p.avatar != null)
                            TextSpan(
                              text: '  ${avatarLabel(p.avatar)}',
                              style: TextStyle(
                                fontSize: 12,
                                color: AppColors.primary,
                              ),
                            ),
                        ],
                      ),
                    ),
                    Text(
                      saved ? profileSummary(p) : "기본값(65kg · 6'30\")으로 계산 중",
                      style: TextStyle(fontSize: 12, color: AppColors.muted),
                    ),
                    Text(
                      loginStatusLine(
                        enabled: scope.auth.googleEnabled,
                        loggedIn: scope.auth.loggedIn,
                        label: scope.auth.label,
                      ),
                      style: TextStyle(fontSize: 11, color: AppColors.muted),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        Divider(height: 1, color: AppColors.line),
        const SizedBox(height: 4),
        // 자주 쓰는 것을 위로
        _Item(
          icon: Icons.favorite_rounded,
          label: ProfileMenuText.mine,
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              _Badge(
                text: '♥ ${marks.fav.length}',
                color: AppColors.hard,
                semantics: '즐겨찾기 ${marks.fav.length}',
              ),
              const SizedBox(width: 4),
              _Badge(
                text: '✓ ${marks.ran.length}',
                color: AppColors.primaryDark,
                semantics: '완주 ${marks.ran.length}',
              ),
            ],
          ),
          onTap: () => pick(ProfileMenuAction.mine),
        ),
        _Item(
          icon: Icons.auto_awesome_rounded,
          label: ProfileMenuText.recommend,
          hint: saved ? recHint : ProfileMenuText.recommendHint,
          // 내 정보가 없으면 추천할 근거가 없어서 프로필 수정으로 보냄
          onTap: () => pick(
            saved ? ProfileMenuAction.recommend : ProfileMenuAction.edit,
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          child: Divider(height: 1, color: AppColors.line),
        ),
        _Item(
          icon: Icons.edit_rounded,
          label: ProfileMenuText.edit,
          hint: ProfileMenuText.editHint,
          onTap: () => pick(ProfileMenuAction.edit),
        ),
        _Item(
          icon: Icons.share_rounded,
          label: ProfileMenuText.share,
          onTap: () => pick(ProfileMenuAction.share),
        ),
        const SizedBox(height: 4),
        // 다크 모드 (위쪽 줄에는 자리가 좁아 여기에만): 바탕을 달리해 메뉴 줄과 구분. 스위치만 누름
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          decoration: BoxDecoration(
            color: AppColors.sand,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Row(
            children: [
              _Icon(Icons.dark_mode_rounded),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  ProfileMenuText.dark,
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: AppColors.ink,
                  ),
                ),
              ),
              const ThemeSwitch(),
            ],
          ),
        ),
        const SizedBox(height: 4),
        _Item(
          icon: Icons.info_outline_rounded,
          label: ProfileMenuText.about,
          hint: ProfileMenuText.aboutHint,
          onTap: () => pick(ProfileMenuAction.about),
        ),
      ],
    );
  }
}

class _Icon extends StatelessWidget {
  const _Icon(this.icon);
  final IconData icon;

  @override
  Widget build(BuildContext context) => CircleAvatar(
    radius: 18,
    backgroundColor: AppColors.primarySoft,
    child: Icon(icon, size: 19, color: AppColors.primary),
  );
}

/// 아이콘 + 이름(+ 작은 설명) + 오른쪽(없으면 ›) 한 줄. 손가락으로 누르기 쉽게 넉넉히
class _Item extends StatelessWidget {
  const _Item({
    required this.icon,
    required this.label,
    this.hint,
    this.trailing,
    required this.onTap,
  });
  final IconData icon;
  final String label;
  final String? hint;
  final Widget? trailing;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
        child: Row(
          children: [
            _Icon(icon),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: AppColors.ink,
                    ),
                  ),
                  if (hint != null)
                    Text(
                      hint!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: AppColors.muted),
                    ),
                ],
              ),
            ),
            trailing ??
                Icon(
                  Icons.chevron_right_rounded,
                  size: 20,
                  color: AppColors.muted,
                ),
          ],
        ),
      ),
    );
  }
}

/// 내 코스 줄의 ♥ · ✓ 수
class _Badge extends StatelessWidget {
  const _Badge({
    required this.text,
    required this.color,
    required this.semantics,
  });
  final String text;
  final Color color;
  final String semantics;

  @override
  Widget build(BuildContext context) => Semantics(
    label: semantics,
    excludeSemantics: true,
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(AppRadius.pill),
      ),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w800,
          color: color,
        ),
      ),
    ),
  );
}
