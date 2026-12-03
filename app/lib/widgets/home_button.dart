// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../theme.dart';

/// "첫 화면으로" 알림. 버튼이 위로 올려 보내면 HomeShell 이 받아 코스 찾기 탭을 새로 만듭니다.
/// (버튼이 HomeShell 을 직접 import 하면 화면 ↔ 위젯이 서로를 부르게 되어 알림으로 잇습니다)
class GoHomeNotification extends Notification {}

/// 다른 탭으로 (프로필 말풍선 메뉴의 내 코스 · 기준 안내 · 내 맞춤 추천). [recommend] 면 코스 찾기를 내 맞춤 조건으로 새로 엶
class GoTabNotification extends Notification {
  GoTabNotification(this.tab, {this.recommend = false});
  final int tab;
  final bool recommend;
}

/// 화면 오른쪽 위 초록 집 버튼(앱 색에 맞춰 그림 아이콘) → 제주오름 첫 화면(코스 찾기)을 처음 상태로 새로 불러옴 (웹의 새로 고침과 같은 느낌)
class HomeButton extends StatelessWidget {
  const HomeButton({super.key});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(right: 8),
    child: Tooltip(
      message: '첫 화면으로',
      child: Semantics(
        button: true,
        label: '첫 화면으로',
        excludeSemantics: true,
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: () => GoHomeNotification().dispatch(context),
          child: CircleAvatar(
            radius: 17,
            backgroundColor: AppColors.primarySoft,
            child: Icon(Icons.home_rounded, size: 20, color: AppColors.primary),
          ),
        ),
      ),
    ),
  );
}
