// 불러오는 중 표시: 초록 사람이 오른쪽을 보고 제자리에서 뜁니다(빙글빙글 도는 동그라미 대신, 러닝 앱다운 모양으로).
// 발밑 땅 점선이 왼쪽으로 흘러 러닝머신 위를 달리는 것처럼 보입니다. 자세 계산은 runner_pose.dart.
// 휴대폰에서 "움직임 줄이기"를 켰으면 멈춘 자세 한 장만 그립니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../runner_pose.dart';
import '../theme.dart';

class RunnerLoader extends StatefulWidget {
  const RunnerLoader({super.key, this.size = 56});

  /// 그림 높이
  final double size;

  @override
  State<RunnerLoader> createState() => _RunnerLoaderState();
}

class _RunnerLoaderState extends State<RunnerLoader> with SingleTickerProviderStateMixin {
  // 한 걸음(왼발·오른발 한 번씩) 0.7초 — 가볍게 조깅하는 빠르기
  late final AnimationController _step = AnimationController(vsync: this, duration: const Duration(milliseconds: 700));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _step.stop();
      _step.value = 0.25; // 다리를 벌린 자세로 멈춤
    } else if (!_step.isAnimating) {
      _step.repeat();
    }
  }

  @override
  void dispose() {
    _step.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: '불러오는 중',
      child: SizedBox(
        width: widget.size * runnerBoxW / runnerBoxH,
        height: widget.size,
        child: CustomPaint(painter: _RunnerPainter(_step, AppColors.primary, AppColors.line)),
      ),
    );
  }
}

class _RunnerPainter extends CustomPainter {
  _RunnerPainter(this.step, this.color, this.ground) : super(repaint: step);
  final Animation<double> step;
  final Color color, ground;

  @override
  void paint(Canvas canvas, Size size) {
    final t = step.value;
    final pose = runnerPose(t);
    canvas.scale(size.width / runnerBoxW, size.height / runnerBoxH);

    // 땅: 점선이 왼쪽으로 흘러감
    final groundPaint = Paint()
      ..color = ground
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    final shift = (t * 2 % 1) * 12;
    for (var x = 6 - shift; x < 58; x += 12) {
      final a = x.clamp(6.0, 58.0), b = (x + 6).clamp(6.0, 58.0);
      if (b > a) canvas.drawLine(Offset(a, runnerGroundY), Offset(b, runnerGroundY), groundPaint);
    }

    canvas.translate(0, pose.bob);
    Paint limb(double opacity) => Paint()
      ..color = color.withValues(alpha: opacity)
      ..strokeWidth = 4.5
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    Offset o(({double x, double y}) p) => Offset(p.x, p.y);

    void leg(double thigh, double shin, Paint p) {
      final knee = limbEnd(runnerHip, thigh, thighLen);
      canvas.drawLine(o(runnerHip), o(knee), p);
      canvas.drawLine(o(knee), o(limbEnd(knee, thigh + shin, shinLen)), p);
    }

    void arm(double upper, Paint p) {
      final elbow = limbEnd(runnerShoulder, upper, upperArmLen);
      canvas.drawLine(o(runnerShoulder), o(elbow), p);
      canvas.drawLine(o(elbow), o(limbEnd(elbow, upper + pose.forearm, forearmLen)), p);
    }

    // 뒤쪽 팔다리는 옅게 먼저, 몸통·머리, 앞쪽 팔다리는 진하게 나중에
    final back = limb(0.45), front = limb(1);
    leg(pose.thighB, pose.shinB, back);
    arm(pose.armB, back);
    canvas.drawLine(o(runnerNeck), o(runnerHip), front..strokeWidth = 5.5);
    canvas.drawCircle(o(runnerHead), runnerHeadR, Paint()..color = color);
    front.strokeWidth = 4.5;
    leg(pose.thighA, pose.shinA, front);
    arm(pose.armA, front);
  }

  @override
  bool shouldRepaint(_RunnerPainter old) => old.color != color || old.ground != ground;
}
