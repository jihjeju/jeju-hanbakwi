// "제주를 찾아서" 배너(widgets/game_banner.dart)의 움직임 계산 — 화면 없이 테스트하려고 따로 둡니다.
// 웹 globals.css 의 .game-banner 움직임과 같은 결: 제목 둥실 · 머리 끄덕 · 먹구름 꿈틀/번쩍 · 물결 흐름 · 칩 숨쉬기 · 빛 지나감.
import 'dart:math' as math;

/// 모든 움직임이 한 바퀴 도는 시간(초). 각 움직임의 주기(2.4 · 3 · 4.8 · 6 · 1.6 · 4초)로 나누어떨어져 이음매 없이 반복됩니다.
const double bannerLoopSeconds = 24;

/// 그림에서 오려 움직이는 조각의 자리(그림 크기에 대한 비율). 웹 .gb-title 등의 --a --b --c --d 와 같은 값.
class BannerPiece {
  const BannerPiece(this.top, this.left, this.height, this.width, this.feather);
  final double top, left, height, width;

  /// 가장자리를 흐리게 하는 폭(조각 크기에 대한 비율) — 움직여도 밑그림과 경계선 없이 이어지게
  final double feather;
}

/// 휴대폰 3:1 그림과 넓은 4:1 그림의 조각 자리
class BannerPieces {
  const BannerPieces({required this.title, required this.head, required this.cloud, required this.sea});
  final BannerPiece title, head, cloud, sea;

  static const mobile = BannerPieces(
    title: BannerPiece(0.04, 0.22, 0.67, 0.55, 0.05),
    head: BannerPiece(0.13, 0.065, 0.41, 0.14, 0.14),
    cloud: BannerPiece(0.06, 0.77, 0.36, 0.23, 0.16),
    sea: BannerPiece(0.69, 0.18, 0.23, 0.58, 0),
  );
  static const wide = BannerPieces(
    title: BannerPiece(0.03, 0.285, 0.70, 0.43, 0.05),
    head: BannerPiece(0.10, 0.155, 0.43, 0.10, 0.14),
    cloud: BannerPiece(0.07, 0.71, 0.41, 0.29, 0.16),
    sea: BannerPiece(0.66, 0.24, 0.23, 0.48, 0),
  );
}

/// 어느 순간(초)의 움직임 값. 이동(dy)은 배너 높이에 대한 비율, 회전은 라디안.
class BannerPose {
  const BannerPose({
    required this.titleScale,
    required this.titleDy,
    required this.headScale,
    required this.headTurn,
    required this.headDy,
    required this.cloudScale,
    required this.cloudTurn,
    required this.cloudFlash,
    required this.seaShift,
    required this.ctaScale,
    required this.ctaGlow,
    required this.shineX,
  });
  final double titleScale, titleDy, headScale, headTurn, headDy, cloudScale, cloudTurn;

  /// 먹구름 번쩍임 0(없음)~1(가장 밝음)
  final double cloudFlash;

  /// 물결 줄이 흘러간 정도 0~1(한 칸)
  final double seaShift;
  final double ctaScale;

  /// 칩 둘레 빛 퍼짐 0~1
  final double ctaGlow;

  /// 지나가는 빛의 가로 자리(-1.2 왼쪽 밖 ~ 1.2 오른쪽 밖)
  final double shineX;

  /// 움직이지 않을 때(기기에서 "움직임 줄이기"를 켰을 때)
  static const still = BannerPose(
    titleScale: 1, titleDy: 0, headScale: 1, headTurn: 0, headDy: 0, cloudScale: 1, cloudTurn: 0,
    cloudFlash: 0, seaShift: 0, ctaScale: 1, ctaGlow: 0, shineX: -1.2,
  );
}

/// 0 → 1 → 0 으로 부드럽게 오가는 값 (주기 [period] 초)
double _wave(double sec, double period) => (1 - math.cos(2 * math.pi * sec / period)) / 2;

double _deg(double d) => d * math.pi / 180;

/// [sec] 초 순간의 움직임. 조각 배율은 늘 1보다 커서(커지는 쪽으로만 움직여) 밑의 원래 그림이 옆으로 비치지 않습니다.
BannerPose bannerPose(double sec) {
  final s = sec % bannerLoopSeconds;
  final title = _wave(s, 2.4);
  final head = _wave(s, 3.0);
  final cloud = _wave(s, 4.8);
  // 번쩍: 먹구름 한 바퀴(4.8초)의 44~50% 사이에 잠깐
  final cp = (s % 4.8) / 4.8;
  final flash = cp > 0.44 && cp < 0.50 ? math.sin((cp - 0.44) / 0.06 * math.pi) : 0.0;
  // 빛: 4초마다 55%~85% 구간에 왼쪽 밖에서 오른쪽 밖으로
  final sp = (s % 4) / 4;
  final shine = sp < 0.55 ? -1.2 : (sp > 0.85 ? 1.2 : -1.2 + (sp - 0.55) / 0.30 * 2.4);
  final cta = _wave(s, 1.6);
  return BannerPose(
    titleScale: 1.01 + 0.035 * title,
    titleDy: -0.01 * title,
    headScale: 1.05 + 0.01 * head,
    headTurn: _deg(-2 + 4 * head),
    headDy: -0.01 * head,
    cloudScale: 1.02 + 0.06 * cloud,
    cloudTurn: _deg(-1.5 * cloud),
    cloudFlash: flash,
    seaShift: (s % 6) / 6,
    ctaScale: 1 + 0.08 * cta,
    ctaGlow: cta,
    shineX: shine,
  );
}
