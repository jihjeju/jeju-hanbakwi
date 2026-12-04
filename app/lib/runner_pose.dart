// 불러오는 중에 제자리에서 뛰는 사람(widgets/runner_loader.dart)의 자세 계산. 화면 없이 테스트합니다(test/runner_pose_test.dart).
// 웹 components/RunnerLoader.tsx 와 같은 그림·같은 각도(웹은 CSS 움직임으로 같은 범위를 오갑니다).
import 'dart:math' as math;

/// 그림판 크기(64 × 68)와 관절 자리. 사람은 오른쪽을 보고 몸을 조금 앞으로 기울입니다.
const double runnerBoxW = 64, runnerBoxH = 68;
const ({double x, double y}) runnerHead = (x: 39, y: 10), runnerNeck = (x: 36, y: 19);
const ({double x, double y}) runnerShoulder = (x: 35, y: 21), runnerHip = (x: 29, y: 37);
const double runnerHeadR = 6, upperArmLen = 10, forearmLen = 9, thighLen = 12, shinLen = 12, runnerGroundY = 65;

/// 한 순간의 자세. 각도는 "아래로 곧게"에서 화면 시계 방향(+)으로 몇 도인지 — +는 뒤(왼쪽), −는 앞(오른쪽).
/// 팔꿈치·무릎 각도는 윗마디에서 더 꺾은 만큼. a = 앞쪽(진하게 그림) 팔다리, b = 뒤쪽(옅게) 팔다리.
typedef RunnerPose = ({
  double thighA, double shinA, double thighB, double shinB,
  double armA, double armB, double forearm, double bob,
});

/// [t] 는 한 걸음 주기(0~1) 안의 자리. 다리와 팔은 서로 반대로 흔들고, 뒤로 간 다리는 무릎을 많이 접고,
/// 두 다리가 가장 벌어졌을 때(공중) 몸이 2 만큼 위로 뜹니다.
RunnerPose runnerPose(double t) {
  final s = math.sin(2 * math.pi * t);
  return (
    thighA: -35 * s, // s=1 이면 앞으로 35°, s=-1 이면 뒤로 35°
    shinA: 35 - 25 * s, // 앞에선 10°만, 뒤에선 60° 접음
    thighB: 35 * s,
    shinB: 35 + 25 * s,
    armA: 30 * s, // 같은 쪽 다리와 반대로
    armB: -30 * s,
    forearm: -80, // 팔꿈치를 앞으로 접은 채
    bob: -2 * s.abs(),
  );
}

/// 관절 [from] 에서 [deg] 방향으로 [len] 만큼 간 끝점
({double x, double y}) limbEnd(({double x, double y}) from, double deg, double len) {
  final r = deg * math.pi / 180;
  return (x: from.x - len * math.sin(r), y: from.y + len * math.cos(r));
}
