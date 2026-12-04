// 달리기 내비 보기 계산 (run_nav.dart) 테스트
import 'package:flutter/painting.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/run.dart' show Fix;
import 'package:jeju_hanbakwi/run_nav.dart';

const lng0 = 126.35, lat0 = 33.36;
const step = 0.0005; // 위도 0.0005도 ≈ 55.6m

/// 갔다가 돌아오는 길 (테스트 코스와 같은 모양): 북쪽 2.2km → 출발점
final List<Pt> outAndBack = [
  [lng0, lat0],
  [lng0, lat0 + 0.01],
  [lng0, lat0 + 0.02],
  [lng0, lat0],
];

void main() {
  group('방향', () {
    test('북 0° · 동 90° · 남 180° · 서 270°', () {
      expect(bearingDeg([lng0, lat0], [lng0, lat0 + step]), closeTo(0, 0.01));
      expect(bearingDeg([lng0, lat0], [lng0 + step, lat0]), closeTo(90, 0.01));
      expect(bearingDeg([lng0, lat0], [lng0, lat0 - step]), closeTo(180, 0.01));
      expect(bearingDeg([lng0, lat0], [lng0 - step, lat0]), closeTo(270, 0.01));
    });

    test('최근 위치들로 달리는 방향을 정함: 북쪽으로 가다 동쪽으로 꺾으면 동쪽', () {
      final north = <Pt>[for (var i = 0; i < 4; i++) [lng0, lat0 + step * i]];
      expect(nextHeading(north, null), closeTo(0, 0.01));
      final turned = <Pt>[...north, [lng0 + step, lat0 + step * 3]];
      expect(nextHeading(turned, 0), closeTo(90, 0.5));
    });

    test('멈춰 서서 몇 m 흔들리면 마지막 방향 그대로', () {
      final jitter = <Pt>[
        [lng0, lat0],
        [lng0 + 0.00003, lat0], // 약 3m
        [lng0, lat0 + 0.00004], // 약 4m
        [lng0 - 0.00002, lat0],
      ];
      expect(nextHeading(jitter, 123), 123);
      expect(nextHeading(jitter, null), isNull); // 처음부터 서 있으면 아직 방향 없음
      expect(nextHeading(<Pt>[[lng0, lat0]], 45), 45);
    });

    test('가장 짧게 돌기: 350° → 10° 는 +20°, 10° → 350° 는 -20°', () {
      expect(turnDeg(350, 10), closeTo(20, 1e-9));
      expect(turnDeg(10, 350), closeTo(-20, 1e-9));
      expect(turnDeg(0, 180), closeTo(180, 1e-9));
      expect(turnDeg(90, 90), 0);
    });
  });

  group('코스 진행', () {
    test('갔다가 돌아오는 길: 가는 길에선 돌아오는 구간으로 건너뛰지 않음', () {
      // 출발점 바로 위: 0번 구간(가는 길)과 2번 구간(돌아오는 길)이 겹치지만 0번
      expect(progressIndex(outAndBack, [lng0, lat0 + step], 0), 0);
      // 북쪽 1.5km 쯤: 1번 구간
      expect(progressIndex(outAndBack, [lng0, lat0 + 0.0135], 0), 1);
      // 겹친 길에선 반환점을 아직 안 밟았으면 1번 그대로, 반환점(20m 안)을 밟으면 2번(돌아오는 길)
      expect(progressIndex(outAndBack, [lng0, lat0 + 0.0195], 1), 1);
      expect(progressIndex(outAndBack, [lng0, lat0 + 0.0199], 1), 2);
      // 이미 돌아오는 길(2번)이면 뒤로 가지 않음
      expect(progressIndex(outAndBack, [lng0, lat0 + 0.015], 2), 2);
    });

    test('코스를 멀리 벗어나면 그대로, 앞쪽에서 다시 들어오면 그 구간', () {
      expect(progressIndex(outAndBack, [lng0 + 0.01, lat0 + 0.005], 0), 0); // 약 930m 옆
      expect(progressIndex(outAndBack, [lng0, lat0 + 0.0195], 0), 1); // 반환점 근처로 바로
    });

    test('지나온 길 · 남은 길로 나누기', () {
      final me = <double>[lng0, lat0 + 0.015];
      expect(passedPath(outAndBack, me, 1), [outAndBack[0], outAndBack[1], me]);
      expect(remainingPath(outAndBack, me, 1), [me, outAndBack[2], outAndBack[3]]);
      expect(passedPath(const [], me, 0), isEmpty);
    });
  });

  group('나침반 · GPS 섞기', () {
    final t0 = DateTime(2026, 12, 4, 7);
    Fix at(double dLat, int sec) => (at: <double>[lng0, lat0 + dLat], time: t0.add(Duration(seconds: sec)));

    test('빠르기: 10초에 55.6m 면 초속 5.6m, 마지막 위치가 4초 넘게 지나면(서 있음) 0', () {
      final run = [at(0, 0), at(step, 10)];
      expect(speedNow(run, t0.add(const Duration(seconds: 11))), closeTo(5.56, 0.05));
      expect(speedNow(run, t0.add(const Duration(seconds: 15))), 0);
      expect(speedNow([at(0, 0)], t0), 0);
    });

    test('느리면 나침반, 빠르면 GPS, 사이는 섞음', () {
      expect(gpsWeight(0), 0);
      expect(gpsWeight(1.5), 0);
      expect(gpsWeight(2.25), closeTo(0.5, 1e-9));
      expect(gpsWeight(6), 1);
      expect(blendHeading(90, 0, 0), 90); // 서 있음 → 휴대폰이 가리키는 쪽
      expect(blendHeading(90, 0, 5), closeTo(0, 1e-9)); // 달림 → 달리는 쪽
      expect(blendHeading(350, 30, 2.25), closeTo(10, 1e-9)); // 반반: 350° 와 30° 사이는 10° (북쪽을 지나 가장 짧게)
      expect(blendHeading(null, 45, 0), 45);
      expect(blendHeading(120, null, 5), 120);
      expect(blendHeading(null, null, 5), isNull);
    });

    test('나침반 흔들림 거르기: 조금씩 따라가고, 359° → 1° 는 북쪽을 지나 짧게', () {
      expect(smoothHeading(null, 370), closeTo(10, 1e-9));
      expect(smoothHeading(0, 100), closeTo(15, 1e-9));
      final h = smoothHeading(359, 1, alpha: 0.5);
      expect(h, closeTo(0, 1e-9));
      var v = 0.0;
      for (var i = 0; i < 40; i++) {
        v = smoothHeading(v, 90);
      }
      expect(v, closeTo(90, 0.5)); // 1초 남짓(30번쯤)이면 다 따라옴
    });
  });

  group('내비 보기 손짓', () {
    test('돌아간 지도: 동쪽이 위(지도 -90°)일 때 손가락을 위로 끌면 지도 위에선 동쪽(+x)', () {
      final w = unrotate(const Offset(0, -10), -90);
      expect(w.dx, closeTo(10, 1e-9));
      expect(w.dy, closeTo(0, 1e-9));
      expect(unrotate(const Offset(3, 4), 0), const Offset(3, 4)); // 북쪽이 위면 그대로
    });

    test('두 손가락: 2배로 벌리면 한 칸 확대, 반으로 오므리면 한 칸 축소, 12~19 안', () {
      expect(pinchZoom(17, 2), closeTo(18, 1e-9));
      expect(pinchZoom(17, 0.5), closeTo(16, 1e-9));
      expect(pinchZoom(18.5, 4), 19);
      expect(pinchZoom(12.5, 0.1), 12);
      expect(pinchZoom(15, 0), 15);
    });

    test('먼 곳(위)을 끌면 같은 손가락 거리에도 땅이 더 많이 움직임', () {
      const lens = NavLens(Size(400, 600));
      final near = lens.planeDelta(const Offset(200, 500), const Offset(200, 520)).dy;
      final far = lens.planeDelta(const Offset(200, 100), const Offset(200, 120)).dy;
      expect(far, greaterThan(near));
      expect(near, greaterThan(0));
    });
  });

  group('지도 눕히기 (NavLens)', () {
    const lens = NavLens(Size(400, 600));

    test('내 자리는 화면 아래쪽에 있고, 눕혀도 움직이지 않음', () {
      expect(lens.pivot, const Offset(200, 600 * 0.72));
      expect(lens.project(lens.pivot), lens.pivot);
    });

    test('앞쪽(위)은 작아지고 멀어 보임: 같은 100px 이 내 자리 위에선 짧게, 아래에선 길게', () {
      final up = lens.pivot.dy - lens.project(lens.pivot - const Offset(0, 100)).dy;
      final down = lens.project(lens.pivot + const Offset(0, 100)).dy - lens.pivot.dy;
      expect(up, lessThan(down));
      expect(up, lessThan(100));
    });

    test('project 와 unproject 는 서로 거꾸로', () {
      for (final p in [const Offset(10, 20), const Offset(390, 0), const Offset(200, 590)]) {
        final back = lens.project(lens.unproject(p));
        expect(back.dx, closeTo(p.dx, 1e-6));
        expect(back.dy, closeTo(p.dy, 1e-6));
      }
    });

    test('실제로 거는 Matrix4 도 같은 자리에 그림', () {
      final m = lens.matrix();
      for (final p in [const Offset(0, 0), const Offset(320, 150), lens.pivot + const Offset(0, 120)]) {
        final a = MatrixUtils.transformPoint(m, p), b = lens.project(p);
        expect(a.dx, closeTo(b.dx, 1e-6));
        expect(a.dy, closeTo(b.dy, 1e-6));
      }
    });

    test('눕히기 전 지도는 화면 네 귀퉁이를 모두 덮을 만큼 크고, 위쪽으로 더 넓음 (위가 비지 않게)', () {
      final r = lens.planeRect();
      for (final corner in [Offset.zero, const Offset(400, 0), const Offset(0, 600), const Offset(400, 600)]) {
        expect(r.contains(lens.unproject(corner)), isTrue);
      }
      expect(r.top, lessThan(-400)); // 화면 위로 한참 더
      expect(r.width, greaterThan(400));
      expect(r.bottom, greaterThanOrEqualTo(600));
    });
  });
}
