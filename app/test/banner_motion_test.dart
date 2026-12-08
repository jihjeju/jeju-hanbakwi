// 게임 배너 움직임 계산: 조각은 늘 커지는 쪽(밑그림이 비치지 않게), 24초마다 이음매 없이 반복, 번쩍 · 빛은 잠깐만
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/banner_motion.dart';

void main() {
  test('제목 · 머리 · 먹구름 조각의 배율은 언제나 1 이상', () {
    for (var t = 0.0; t < bannerLoopSeconds; t += 0.05) {
      final p = bannerPose(t);
      expect(p.titleScale, greaterThanOrEqualTo(1.0));
      expect(p.headScale, greaterThanOrEqualTo(1.0));
      expect(p.cloudScale, greaterThanOrEqualTo(1.0));
    }
  });

  test('24초 뒤에는 처음과 같은 자세 (이음매 없음)', () {
    for (final t in [0.0, 1.3, 7.7]) {
      final a = bannerPose(t), b = bannerPose(t + bannerLoopSeconds);
      expect(b.titleScale, closeTo(a.titleScale, 1e-9));
      expect(b.headTurn, closeTo(a.headTurn, 1e-9));
      expect(b.cloudScale, closeTo(a.cloudScale, 1e-9));
      expect(b.shineX, closeTo(a.shineX, 1e-9));
    }
  });

  test('제목은 1.2초에 가장 크게 떠오르고, 먹구름 번쩍임은 한 바퀴의 짧은 구간에만', () {
    expect(bannerPose(1.2).titleScale, closeTo(1.045, 1e-9));
    expect(bannerPose(1.2).titleDy, closeTo(-0.01, 1e-9));
    expect(bannerPose(0).cloudFlash, 0);
    expect(bannerPose(4.8 * 0.47).cloudFlash, greaterThan(0.9));
    final flashing = [for (var t = 0.0; t < 4.8; t += 0.01) bannerPose(t).cloudFlash > 0].where((x) => x).length;
    expect(flashing, lessThan(40)); // 4.8초 중 0.3초 남짓
  });

  test('빛은 4초마다 왼쪽 밖에서 오른쪽 밖으로 지나간다', () {
    expect(bannerPose(0).shineX, -1.2);
    expect(bannerPose(4 * 0.70).shineX, closeTo(0, 1e-9));
    expect(bannerPose(4 * 0.90).shineX, 1.2);
  });

  test('멈춘 자세는 모두 제자리', () {
    const s = BannerPose.still;
    expect([s.titleScale, s.headScale, s.cloudScale, s.ctaScale], everyElement(1.0));
    expect([s.titleDy, s.headTurn, s.cloudFlash, s.ctaGlow], everyElement(0.0));
  });
}
