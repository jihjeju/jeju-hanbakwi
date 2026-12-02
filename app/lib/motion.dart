// 움직임 계산 (순수 함수 — 화면 없이 테스트: test/motion_test.dart)
//  - 첫 화면: "제주오름" 글자가 물결(웨이브)처럼 부드럽게 한 글자씩 계단을 오른 뒤, 다시 물결치듯 한 줄로 정렬
//  - 불러오는 중: 오른쪽 아래 검정 달리는 사람이 통통 뛰는 모양
import 'dart:math' as math;

/// 계단 한 칸 높이(논리 픽셀): 뒤 글자일수록 이만큼씩 더 높이 앉음 → 오르막 계단 모양
const double stairRise = 9;

/// 글자가 떠오르기 시작하는 아래쪽 거리
const double stairDrop = 36;

/// 떠오를 때 물결처럼 살짝 더 올라갔다 내려앉는 높이 (뚝 끊기지 않게 작게)
const double stairWave = 6;

/// 계단을 다 오른 뒤 한 줄로 다시 정렬하기 시작하는 때(전체 진행 중)
const double stairSettleStart = 0.75;

/// 부드럽게 시작해 부드럽게 끝나는 곡선(사인). 0→0, 1→1, 처음과 끝의 속도가 0 이라 뚝 끊기지 않음
double _smooth(double x) => 0.5 - 0.5 * math.cos(math.pi * x.clamp(0.0, 1.0));

/// 첫 화면 글자 [index]번째(0부터, 모두 [count]자)의 위치·보이기.
/// [t] 는 전체 움직임의 진행(0~1).
///  1) 오르기: 글자마다 조금씩 늦게(0.1 + 0.1 × 순서부터) 0.35 동안 아래에서 사인 곡선으로 떠올라 자기 계단
///     (위로 index × [stairRise])에 앉음. 앞뒤 글자가 겹쳐 움직여 물결이 왼쪽에서 오른쪽으로 지나가는 모양
///  2) 정렬: [stairSettleStart] 부터 글자마다 조금씩 늦게 내려와 한 줄(dy 0)로 — 정렬도 물결치듯
/// dy 는 위가 음수(Flutter 좌표).
({double dy, double opacity}) stairStep(int index, int count, double t) {
  final gap = (0.3 / math.max(count - 1, 1)).clamp(0.0, 0.1); // 4자면 0.1 → 마지막 글자 0.4~0.75
  final p = ((t - (0.1 + index * gap)) / 0.35).clamp(0.0, 1.0); // 이 글자의 오르기 진행
  final stair = -index * stairRise;
  final climb = (stair + stairDrop) + (stair - (stair + stairDrop)) * _smooth(p) - math.sin(math.pi * p) * stairWave;
  // 정렬: 글자마다 0.025 씩 늦게, 0.17 동안 부드럽게 내려옴 (마지막 글자도 t=1 전에 끝)
  final settleGap = (0.075 / math.max(count - 1, 1)).clamp(0.0, 0.025);
  final s = (t - (stairSettleStart + index * settleGap)) / 0.17;
  return (dy: climb * (1 - _smooth(s)), opacity: _smooth(p * 1.6));
}

/// 검정 달리는 사람이 뛰는 모양: 한 걸음([t] 0~1)마다 두 번 통통(위로 최대 [bounce]), 몸을 앞뒤로 살짝 기울임(라디안)
({double dy, double tilt}) runnerBob(double t, {double bounce = 4}) {
  final phase = t * 2 * math.pi;
  return (dy: -(math.sin(phase * 2).abs()) * bounce, tilt: math.sin(phase) * 0.08);
}
