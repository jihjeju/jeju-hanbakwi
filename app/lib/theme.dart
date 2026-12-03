// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import 'format.dart' show Tone;

/// 디자인 토큰(docs/design.md). 웹의 globals.css 와 같은 값입니다. 색은 여기 한 곳에서만 정합니다.
class AppColors {
  static const primary = Color(0xFF2E9E5B); // 오름 초록: 주요 버튼, 선택된 칩, 코스 선
  static const primaryDark = Color(0xFF23804A); // 눌림, 지도 출발점
  static const primarySoft = Color(0xFFE6F4EC); // 옅은 초록 바탕(번호 동그라미, 지나는 오름 칩)
  static const accent = Color(0xFFF2994A); // 감귤: 기준 위치, 출발점 고리, 검색에서 맞은 글자
  static const oreum = Color(0xFF8A5A3B); // 화산송이 갈색: 오름 ▲
  static const crown = Color(0xFFFFC83D); // 왕관 노랑: 지도에서 완주한 코스 번호 위 왕관 (normal 보다 밝아 노란 번호 위에서도 보임)
  static const ink = Color(0xFF1E2A22); // 본문 글자
  static const muted = Color(0xFF66736B); // 보조 글자
  static const line = Color(0xFFE3E8E4); // 테두리
  static const sand = Color(0xFFF6F8F6); // 페이지 바탕
  static const surface = Color(0xFFFFFFFF); // 카드 바탕

  // 난이도 · 경사도 (쉬움/완만 · 보통 · 어려움/가파름)
  static const easy = Color(0xFF2E9E5B);
  static const normal = Color(0xFFE0A100);
  static const normalInk = Color(0xFF8A6300); // 노란 배지 위 글자
  static const hard = Color(0xFFD9480F);

  // 프로필 그림(제주 일러스트, widgets/jeju_avatar.dart)에서만 쓰는 색
  static const stone = Color(0xFF7B8580); // 현무암 회색: 돌하르방
  static const stoneDark = Color(0xFF4A524E); // 짙은 현무암: 돌하르방 눈·모자, 해녀 물옷, 조랑말 갈기
  static const sea = Color(0xFF3A8FC7); // 제주 바다: 해녀·성산일출봉·돌고래
  static const camellia = Color(0xFFD63B4A); // 동백 빨강
  static const skin = Color(0xFFF2C6A0); // 해녀 얼굴
}

/// 그림 지도의 바탕(타일) 색 바꾸기: 채도를 반으로 줄이고 조금 밝고 따뜻하게 (웹 globals.css 의 .map-illust 와 비슷한 느낌)
const List<double> illustTileMatrix = [
  0.5578, 0.3290, 0.0332, 0, 26, //
  0.0978, 0.7890, 0.0332, 0, 24,
  0.0978, 0.3290, 0.4932, 0, 14,
  0, 0, 0, 1, 0,
];

class AppRadius {
  static const double card = 16;
  static const double pill = 999;
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: AppColors.primary,
    brightness: Brightness.light,
  ).copyWith(
    primary: AppColors.primary,
    secondary: AppColors.accent,
    surface: AppColors.surface,
    onSurface: AppColors.ink,
    outline: AppColors.line,
  );
  const pill = StadiumBorder();
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: AppColors.sand,
    // 글꼴은 앱에 함께 넣은 Pretendard 를 씁니다. (pubspec.yaml 의 fonts)
    fontFamily: 'Pretendard',
    // textTheme 은 따로 주지 않습니다. Typography.xxx 를 넣으면 그 안의 Roboto 가 한글 너비를 틀어지게 합니다.
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.surface,
      foregroundColor: AppColors.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    cardTheme: CardThemeData(
      color: AppColors.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppRadius.card),
        side: const BorderSide(color: AppColors.line),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: ButtonStyle(
        shape: const WidgetStatePropertyAll(pill),
        backgroundColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.pressed) ? AppColors.primaryDark : AppColors.primary,
        ),
        foregroundColor: const WidgetStatePropertyAll(Colors.white),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 20, vertical: 14)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: ButtonStyle(
        shape: const WidgetStatePropertyAll(pill),
        side: const WidgetStatePropertyAll(BorderSide(color: AppColors.line)),
        foregroundColor: const WidgetStatePropertyAll(AppColors.ink),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 20, vertical: 14)),
      ),
    ),
    chipTheme: ChipThemeData(
      shape: const StadiumBorder(side: BorderSide(color: AppColors.line)),
      backgroundColor: AppColors.surface,
      selectedColor: AppColors.primary,
      // 칩 글자 스타일에는 글꼴과 크기를 꼭 함께 적습니다(웹 실행에서 한글이 잘리지 않게).
      labelStyle: const TextStyle(fontFamily: 'Pretendard', fontSize: 14, color: AppColors.ink),
      secondaryLabelStyle: const TextStyle(fontFamily: 'Pretendard', fontSize: 14, color: Colors.white),
      checkmarkColor: Colors.white,
      showCheckmark: false,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.sand,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      hintStyle: TextStyle(color: AppColors.muted.withValues(alpha: 0.5)),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.pill),
        borderSide: const BorderSide(color: AppColors.line),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.pill),
        borderSide: const BorderSide(color: AppColors.line),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.pill),
        borderSide: const BorderSide(color: AppColors.accent, width: 2),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AppColors.surface,
      indicatorColor: AppColors.primary.withValues(alpha: 0.15),
    ),
  );
}

/// 난이도·경사도 단계 → 색 (지도 번호·경사도 길·배지)
Color toneColor(Tone tone) => switch (tone) {
  Tone.easy => AppColors.easy,
  Tone.normal => AppColors.normal,
  Tone.hard => AppColors.hard,
};
