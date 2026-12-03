// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../theme.dart';

/// 해·달 스위치(웹 ThemeToggle 과 같음): 밝은 화면이면 동그란 손잡이가 달을 가려 해가 보이고, 어두운 화면이면 해를 가려 달이 보임.
class ThemeSwitch extends StatelessWidget {
  const ThemeSwitch({super.key});

  @override
  Widget build(BuildContext context) {
    final c = AppScope.of(context).theme;
    if (c == null) return const SizedBox.shrink();
    return ListenableBuilder(
      listenable: c,
      builder: (context, _) {
        final dark = c.dark;
        return Semantics(
          button: true,
          toggled: dark,
          label: '다크 모드',
          onTap: () => c.setDark(!dark), // 화면 읽기 프로그램에서도 두 번 눌러 바꿈
          excludeSemantics: true,
          child: Tooltip(
            message: dark ? '밝은 화면으로' : '어두운 화면으로',
            child: InkWell(
              borderRadius: BorderRadius.circular(AppRadius.pill),
              onTap: () => c.setDark(!dark),
              child: Container(
                width: 54,
                height: 30,
                padding: const EdgeInsets.all(2),
                decoration: BoxDecoration(
                  color: AppColors.sand,
                  borderRadius: BorderRadius.circular(AppRadius.pill),
                  border: Border.all(color: AppColors.line),
                ),
                child: Stack(
                  children: [
                    const Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Padding(padding: EdgeInsets.only(left: 4), child: Icon(Icons.wb_sunny_rounded, size: 15, color: AppColors.accent)),
                        Padding(padding: EdgeInsets.only(right: 4), child: Icon(Icons.dark_mode_rounded, size: 15, color: AppColors.crown)),
                      ],
                    ),
                    // 손잡이: 밝게면 오른쪽(달 위), 어둡게면 왼쪽(해 위)
                    AnimatedAlign(
                      alignment: dark ? Alignment.centerLeft : Alignment.centerRight,
                      duration: const Duration(milliseconds: 250),
                      curve: Curves.easeOut,
                      child: Container(
                        width: 24,
                        height: 24,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: dark ? AppColors.line : AppColors.surface,
                          border: Border.all(color: dark ? AppColors.muted.withValues(alpha: 0.4) : AppColors.line),
                          boxShadow: const [BoxShadow(color: Color(0x22000000), blurRadius: 2, offset: Offset(0, 1))],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
