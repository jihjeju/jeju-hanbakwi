// 달리기 "내비 보기" 계산 (순수 함수 — 화면·GPS 없이 테스트: test/run_nav_test.dart).
// 달리는 방향(heading) · 코스에서 지금 어디쯤인지 · 지도를 뒤로 눕힐 때의 화면 좌표를 셉니다.
// 위치는 코스 길과 같은 [경도, 위도] 모양(Pt). 방향은 북쪽 0°, 시계 방향으로 늘어남(동쪽 90°).

import 'dart:math' as math;

import 'package:flutter/widgets.dart' show Matrix4, Offset, Rect, Size;

import 'models/course.dart';
import 'route.dart';
import 'run.dart' show Fix, distanceToSegmentM, minStepM, offCourseM;

/// 이보다 적게 움직였으면 방향을 새로 정하지 않음: 멈춰 섰을 때 GPS 가 몇 m 흔들려도 지도가 빙글 돌지 않게
const double headingMinM = 8;

/// 코스의 다음 점에 이만큼(m) 다가가면 그 점을 지난 것으로 봄 (반환점에서 돌아오는 구간으로 넘어가려고)
const double reachPointM = 20;

/// 방향을 셀 때 쓰는 최근 위치 수 (1초에 한 번쯤 들어오므로 몇 초 치)
const int headingKeep = 6;

/// a 에서 b 를 보는 방향(°). 0 = 북, 90 = 동
double bearingDeg(Pt a, Pt b) {
  final la1 = a[1] * math.pi / 180, la2 = b[1] * math.pi / 180;
  final dl = (b[0] - a[0]) * math.pi / 180;
  final y = math.sin(dl) * math.cos(la2);
  final x = math.cos(la1) * math.sin(la2) - math.sin(la1) * math.cos(la2) * math.cos(dl);
  return (math.atan2(y, x) * 180 / math.pi + 360) % 360;
}

/// 최근 위치들(오래된 것 → 새것)로 달리는 방향을 정함.
/// 지금 자리에서 [headingMinM] 넘게 떨어진 가장 최근 점 → 지금 자리 방향. 그런 점이 없으면(멈춤) [previous] 그대로.
/// 마지막 한 걸음이 [minStepM] 보다 짧으면(서서 흔들림) 바로 [previous] — 조금 전 점과 이어 재면 서 있는데도 방향이 틀어짐
double? nextHeading(List<Pt> recent, double? previous) {
  if (recent.length < 2) return previous;
  final now = recent.last;
  if (distanceM(recent[recent.length - 2], now) < minStepM) return previous;
  for (var i = recent.length - 2; i >= 0; i--) {
    if (distanceM(recent[i], now) >= headingMinM) return bearingDeg(recent[i], now);
  }
  return previous;
}

/// from° 에서 to° 로 가장 적게 도는 각도 (-180 ~ 180). 350° → 10° 는 +20° (340° 거꾸로 돌지 않게)
double turnDeg(double from, double to) {
  final d = (to - from) % 360;
  return d > 180 ? d - 360 : d;
}

/// 코스에서 지금 몇 번째 구간(path[i] → path[i+1])에 있는지.
/// 지난번 구간 [from] 부터 길을 따라 [aheadM] 안의 구간만 봄 — 갔다가 돌아오는 코스에서 돌아오는 길로 건너뛰지 않게.
/// 가는 길과 돌아오는 길이 겹치면 거리로는 가릴 수 없어서, 구간 끝점에 [reachPointM] 안으로 다가가야 다음 구간으로 넘어감.
/// 그 안에 가까운 구간이 없으면(코스를 벗어났다 앞쪽에서 다시 들어옴) 남은 구간 가운데 [offCourseM] 안의 것, 그것도 없으면 그대로
int progressIndex(List<Pt> path, Pt me, int from, {double aheadM = 200}) {
  if (path.length < 2) return 0;
  final last = path.length - 2;
  var start = from.clamp(0, last);
  while (start < last && distanceM(me, path[start + 1]) <= reachPointM) {
    start++;
  }
  var best = start;
  var bestD = distanceToSegmentM(me, path[start], path[start + 1]);
  var along = distanceM(me, path[start + 1]); // 내 자리에서 다음 구간 시작까지 길을 따라 간 거리
  for (var j = start + 1; j <= last && along <= aheadM; j++) {
    final d = distanceToSegmentM(me, path[j], path[j + 1]);
    if (d < bestD) {
      best = j;
      bestD = d;
    }
    along += distanceM(path[j], path[j + 1]);
  }
  if (bestD <= offCourseM) return best;
  for (var j = start + 1; j <= last; j++) {
    final d = distanceToSegmentM(me, path[j], path[j + 1]);
    if (d <= offCourseM && d < bestD) {
      best = j;
      bestD = d;
    }
  }
  return bestD <= offCourseM ? best : start;
}

/// 나침반 · GPS 섞기: 이보다 느리면(초속 m, 걷기쯤) 휴대폰 나침반 방향, [gpsFromMps] 보다 빠르면(가볍게 뛰기) GPS 이동 방향.
/// 서 있을 땐 GPS 이동 방향을 알 수 없고, 달릴 땐 휴대폰이 주머니·팔에서 흔들려 나침반이 달리는 방향과 다름
const double compassUntilMps = 1.5;
const double gpsFromMps = 3.0;

/// 마지막 위치가 이보다 오래됐으면 멈춘 것으로 봄 (위치는 5m 움직일 때마다 오므로, 서 있으면 새 위치가 안 옴)
const Duration stillAfter = Duration(seconds: 4);

/// 지금 빠르기(초속 m): 최근 위치들의 처음 → 끝 거리 ÷ 시간. 마지막 위치가 [stillAfter] 보다 오래됐으면 0
double speedNow(List<Fix> recent, DateTime now) {
  if (recent.length < 2 || now.difference(recent.last.time) > stillAfter) return 0;
  final sec = recent.last.time.difference(recent.first.time).inMilliseconds / 1000;
  if (sec <= 0) return 0;
  var m = 0.0;
  for (var i = 1; i < recent.length; i++) {
    m += distanceM(recent[i - 1].at, recent[i].at);
  }
  return m / sec;
}

/// GPS 방향을 얼마나 믿을지 0~1 (느리면 0 = 나침반만, 빠르면 1 = GPS 만, 사이는 비례)
double gpsWeight(double speedMps) => ((speedMps - compassUntilMps) / (gpsFromMps - compassUntilMps)).clamp(0.0, 1.0).toDouble();

/// 나침반 방향과 GPS 이동 방향을 빠르기에 맞춰 섞음. 한쪽이 없으면 다른 쪽, 둘 다 없으면 null
double? blendHeading(double? compass, double? gps, double speedMps) {
  if (compass == null) return gps;
  if (gps == null) return compass;
  return (compass + turnDeg(compass, gps) * gpsWeight(speedMps)) % 360;
}

/// 나침반 흔들림 거르기: 지난 값에서 새 값 쪽으로 [alpha] 만큼만 (가장 짧은 쪽으로, 359° ↔ 1° 도 2° 차이로).
/// 나침반은 1초에 30번쯤 오므로 0.15 면 0.2초쯤 걸려 따라감 — 손 떨림은 지우고 휴대폰을 돌리면 금방 따라옴
double smoothHeading(double? previous, double next, {double alpha = 0.15}) =>
    previous == null ? next % 360 : (previous + turnDeg(previous, next) * alpha) % 360;

/// 화면에서 움직인 만큼([screen])을, [rotationDeg] 만큼 시계 방향으로 돌아간 지도 위에서의 움직임으로 바꿈.
/// 내비 보기는 지도가 달리는 방향으로 돌아가 있어서, 손가락을 위로 끌면 지도 위에선 "달리는 방향"으로 움직인 것
Offset unrotate(Offset screen, double rotationDeg) {
  final r = rotationDeg * math.pi / 180;
  final c = math.cos(r), s = math.sin(r);
  return Offset(c * screen.dx + s * screen.dy, -s * screen.dx + c * screen.dy);
}

/// 두 손가락 벌린 정도(scale) → 확대 정도. 2배로 벌리면 한 칸 확대. 너무 멀리·가까이 가지 않게 [min]~[max]
double pinchZoom(double startZoom, double scale, {double min = 12, double max = 19}) =>
    (startZoom + math.log(scale <= 0 ? 1 : scale) / math.ln2).clamp(min, max).toDouble();

/// 지나온 코스: 출발점 ~ 지금 구간 시작점 ~ 내 자리
List<Pt> passedPath(List<Pt> path, Pt me, int index) =>
    path.length < 2 ? const [] : [...path.sublist(0, index.clamp(0, path.length - 2) + 1), me];

/// 남은 코스: 내 자리 ~ 다음 점 ~ 도착점
List<Pt> remainingPath(List<Pt> path, Pt me, int index) =>
    path.length < 2 ? path : [me, ...path.sublist(index.clamp(0, path.length - 2) + 1)];

/// 내비 보기 렌즈: 평평한 지도를 화면 안쪽으로 [tiltDeg] 만큼 눕혀(원근) 앞쪽 길이 멀리까지 보이게 함.
/// 눕히는 축을 내 자리([pivot])에 두므로 내 자리는 화면에서 움직이지 않고, 그 위에 화살표를 세워 그릴 수 있음.
/// 좌표는 모두 지도 칸([size]) 안의 논리 픽셀.
class NavLens {
  const NavLens(this.size, {this.tiltDeg = 45, this.meAt = 0.72, this.depth = 1.8});

  final Size size;
  final double tiltDeg; // 눕히는 각도 (0 이면 평면)
  final double meAt; // 내 자리의 세로 자리 (0 = 맨 위, 1 = 맨 아래). 아래쪽에 두어 앞길을 넓게
  final double depth; // 원근 세기: 칸 높이의 몇 배 떨어져서 보는지 (작을수록 먼 곳이 더 작아짐)

  Offset get pivot => Offset(size.width / 2, size.height * meAt);
  double get _p => 1 / (depth * size.height);
  double get _s => math.sin(tiltDeg * math.pi / 180);
  double get _c => math.cos(tiltDeg * math.pi / 180);

  /// 눕히기 전 지도 위 점 → 화면에 보이는 점
  Offset project(Offset plane) {
    final x = plane.dx - pivot.dx, y = plane.dy - pivot.dy;
    final w = 1 - _p * y * _s;
    return pivot + Offset(x / w, y * _c / w);
  }

  /// 화면에 보이는 점 → 눕히기 전 지도 위 점 (project 를 거꾸로)
  Offset unproject(Offset screen) {
    final sx = screen.dx - pivot.dx, sy = screen.dy - pivot.dy;
    final y = sy / (_c + _p * sy * _s);
    final w = 1 - _p * y * _s;
    return pivot + Offset(sx * w, y);
  }

  /// 손가락이 화면에서 [from] → [to] 로 움직였을 때 눕히기 전 지도 위에서 움직인 만큼.
  /// 먼 곳(위)을 끌면 조금만 끌어도 땅은 많이 움직임 — 손가락 밑의 땅이 손가락을 따라오게
  Offset planeDelta(Offset from, Offset to) => unproject(to) - unproject(from);

  /// 화면 네 귀퉁이까지 지도가 비지 않게 하려면 눕히기 전 지도가 덮어야 할 칸. 위쪽(먼 곳)이 훨씬 넓고 높음
  Rect planeRect() {
    final pts = [
      for (final s in [Offset.zero, Offset(size.width, 0), Offset(0, size.height), Offset(size.width, size.height)]) unproject(s),
    ];
    final xs = pts.map((p) => p.dx), ys = pts.map((p) => p.dy);
    return Rect.fromLTRB(xs.reduce(math.min), ys.reduce(math.min), xs.reduce(math.max), ys.reduce(math.max)).inflate(8);
  }

  /// 화면에 실제로 거는 변환. pivot 을 축으로 원근을 주고 눕힘 (project 와 같은 계산)
  Matrix4 matrix() => Matrix4.translationValues(pivot.dx, pivot.dy, 0)
    ..multiply(Matrix4.identity()..setEntry(3, 2, _p))
    ..multiply(Matrix4.rotationX(-tiltDeg * math.pi / 180))
    ..multiply(Matrix4.translationValues(-pivot.dx, -pivot.dy, 0));
}
