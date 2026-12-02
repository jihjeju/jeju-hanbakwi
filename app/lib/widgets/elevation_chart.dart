// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../format.dart';
import '../models/course.dart';
import '../route.dart';
import '../theme.dart';

/// 높이 그래프. 손가락을 올리거나(끌기) 누르면 그 지점에 세로선과 점, 위에 "거리 · 해발 · 오르막/내리막 %",
/// 그리고 [onHover](출발부터 m)로 알려 줍니다 → 지도에 그 지점 점. 손을 떼면 null.
class ElevationChart extends StatelessWidget {
  const ElevationChart({super.key, required this.profile, this.hoverM, required this.onHover});

  final List<Pt> profile;
  final double? hoverM;
  final ValueChanged<double?> onHover;

  @override
  Widget build(BuildContext context) {
    if (profile.length < 2) return const Text('높이 자료가 없어요.', style: TextStyle(color: AppColors.muted));
    final total = profile.last[0];
    final eles = profile.map((p) => p[1]);
    final minEle = eles.reduce((a, b) => a < b ? a : b);
    final maxEle = eles.reduce((a, b) => a > b ? a : b);

    return LayoutBuilder(
      builder: (context, box) {
        void point(Offset local) => onHover((local.dx / box.maxWidth).clamp(0.0, 1.0) * total);
        final at = hoverM;
        final grade = at == null ? 0.0 : gradeAt(profile, at);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              height: 22,
              child: at == null
                  ? const Text('그래프를 누르거나 손가락을 올려 보세요', style: TextStyle(fontSize: 12, color: AppColors.muted))
                  : Text(
                      '${formatDistance(at)} · 해발 ${elevationAt(profile, at).round()}m · '
                      '${grade >= 0 ? '오르막' : '내리막'} ${grade.abs().round()}%',
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.ink),
                    ),
            ),
            Semantics(
              label: '높이 그래프: 가장 낮은 곳 ${minEle.round()}m, 가장 높은 곳 ${maxEle.round()}m',
              child: GestureDetector(
                onTapDown: (d) => point(d.localPosition),
                onHorizontalDragStart: (d) => point(d.localPosition),
                onHorizontalDragUpdate: (d) => point(d.localPosition),
                onHorizontalDragEnd: (_) => onHover(null),
                onTapUp: (_) {}, // 누른 지점은 손을 떼도 남겨 둠(다시 누르면 옮김)
                child: CustomPaint(
                  size: Size(box.maxWidth, 140),
                  painter: _ChartPainter(profile, at, minEle, maxEle, total),
                ),
              ),
            ),
            const SizedBox(height: 4),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('출발 0km', style: TextStyle(fontSize: 12, color: AppColors.muted)),
                Text('해발 ${minEle.round()}m ~ ${maxEle.round()}m', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                Text(formatDistance(total), style: const TextStyle(fontSize: 12, color: AppColors.muted)),
              ],
            ),
          ],
        );
      },
    );
  }
}

class _ChartPainter extends CustomPainter {
  _ChartPainter(this.profile, this.at, this.minEle, this.maxEle, this.total);
  final List<Pt> profile;
  final double? at;
  final double minEle, maxEle, total;

  @override
  void paint(Canvas canvas, Size size) {
    // 웹 profileChart 와 같은 높이 축: 아래위 여유, 평평해도 최소 40m 폭
    final span = (maxEle - minEle) < 40 ? 40.0 : maxEle - minEle;
    final bottom = minEle - span * 0.15;
    double x(double d) => d / total * size.width;
    double y(double e) => size.height - (e - bottom) / (span * 1.3) * size.height;

    final line = Path()..moveTo(x(profile.first[0]), y(profile.first[1]));
    for (final p in profile.skip(1)) {
      line.lineTo(x(p[0]), y(p[1]));
    }
    final area = Path.from(line)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(area, Paint()..color = AppColors.primary.withValues(alpha: 0.15));
    canvas.drawPath(
      line,
      Paint()
        ..color = AppColors.primary
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5
        ..strokeJoin = StrokeJoin.round,
    );
    final d = at;
    if (d != null) {
      final px = x(d);
      canvas.drawLine(Offset(px, 0), Offset(px, size.height), Paint()..color = AppColors.ink.withValues(alpha: 0.4));
      final py = y(elevationAt(profile, d));
      canvas.drawCircle(Offset(px, py), 6, Paint()..color = Colors.white);
      canvas.drawCircle(Offset(px, py), 4.5, Paint()..color = AppColors.ink);
    }
  }

  @override
  bool shouldRepaint(covariant _ChartPainter old) => old.at != at || old.profile != profile;
}
