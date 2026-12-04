// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import 'format.dart' show Tone;

/// 디자인 토큰(docs/design.md). 웹의 globals.css 와 같은 값입니다. 색은 여기 한 곳에서만 정합니다.
///
/// 다크 모드: 밝기에 따라 바뀌는 색은 const 대신 getter 로 두고, 앱(app.dart)이 테마를 바꿀 때 [useDark] 로 알려 줍니다.
/// 화면 코드는 그대로 AppColors.ink 처럼 쓰고(웹의 var(--color-ink) 와 같은 생각), 바뀐 뒤 앱이 화면 전체를 다시 그립니다.
/// primary · easy · hard 는 밝은 화면에서 글자·흰 글자 버튼이 4.5:1 넘게 진하게, 어두운 화면에서는 밝게 둡니다. accent 는 그대로.
class AppColors {
  static bool _dark = false;
  static bool get isDark => _dark;

  /// 지금 어두운 화면인지 알려 줌 (app.dart 에서만 부름)
  static void useDark(bool dark) => _dark = dark;

  static Color _pick(int light, int dark) => Color(_dark ? dark : light);

  static Color get primary => _pick(0xFF1F7A45, 0xFF2E9E5B); // 오름 초록: 주요 버튼, 선택된 칩, 코스 선 (밝은 #2E9E5B 는 흰 바탕에서 3.4:1 이라 흐림)
  static Color get primaryDark => _pick(0xFF18633A, 0xFF4CC47F); // 눌림, 지도 출발점 (어두우면 밝은 초록이 눈에 띔)
  static Color get primarySoft => _pick(0xFFE6F4EC, 0xFF1D3A29); // 옅은 초록 바탕(번호 동그라미, 지나는 오름 칩)
  static const accent = Color(0xFFF2994A); // 감귤: 기준 위치, 출발점 고리, 검색에서 맞은 글자
  static const oreum = Color(0xFF8A5A3B); // 화산송이 갈색: 오름 ▲
  static const crown = Color(0xFFFFC83D); // 왕관 노랑: 지도에서 완주한 코스 번호 위 왕관 (normal 보다 밝아 노란 번호 위에서도 보임)
  static Color get ink => _pick(0xFF1E2A22, 0xFFE4EBE6); // 본문 글자
  static Color get muted => _pick(0xFF66736B, 0xFF9AA9A0); // 보조 글자
  static Color get line => _pick(0xFFE3E8E4, 0xFF2E3B33); // 테두리
  static Color get sand => _pick(0xFFF6F8F6, 0xFF0F1612); // 페이지 바탕
  static Color get surface => _pick(0xFFFFFFFF, 0xFF18221C); // 카드 바탕

  // 난이도 · 경사도 (쉬움/완만 · 보통 · 어려움/가파름)
  static Color get easy => _pick(0xFF1F7A45, 0xFF2E9E5B);
  static const normal = Color(0xFFE0A100);
  static Color get normalInk => _pick(0xFF8A6300, 0xFFF0C24A); // 노란 배지 위 글자 (어두우면 밝게)
  static Color get hard => _pick(0xFFB93D0B, 0xFFF0703C); // 옅은 바탕 위 글자도 4.5:1 넘게, 어두운 바탕에서는 밝게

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

/// 어두운 화면의 지도 바탕: 밝기를 뒤집되 색상은 돌려(웹 invert + hue-rotate(180deg)) 바다는 파랗게, 조금 어둡고 흐리게
const List<double> darkTileMatrix = [
  0.25, -0.5, -0.5, 0, 200, //
  -0.5, 0.25, -0.5, 0, 205,
  -0.5, -0.5, 0.25, 0, 200,
  0, 0, 0, 1, 0,
];

class AppRadius {
  static const double card = 16;
  static const double pill = 999;
}

/// 지금 밝기(AppColors.isDark)에 맞는 테마
ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: AppColors.primary,
    brightness: AppColors.isDark ? Brightness.dark : Brightness.light,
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
    appBarTheme: AppBarTheme(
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
        side: BorderSide(color: AppColors.line),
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
        side: WidgetStatePropertyAll(BorderSide(color: AppColors.line)),
        foregroundColor: WidgetStatePropertyAll(AppColors.ink),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 20, vertical: 14)),
      ),
    ),
    chipTheme: ChipThemeData(
      shape: StadiumBorder(side: BorderSide(color: AppColors.line)),
      backgroundColor: AppColors.surface,
      selectedColor: AppColors.primary,
      // 칩 글자 스타일에는 글꼴과 크기를 꼭 함께 적습니다(웹 실행에서 한글이 잘리지 않게).
      labelStyle: TextStyle(fontFamily: 'Pretendard', fontSize: 14, color: AppColors.ink),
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
        borderSide: BorderSide(color: AppColors.line),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppRadius.pill),
        borderSide: BorderSide(color: AppColors.line),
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
