// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../models/course.dart';
import '../route.dart';
import '../theme.dart';

/// 코스 모양 그림: 그 코스의 실제 길(shape)을 그리고 지나는 오름을 ▲ 로, 출발점은 감귤색 고리로.
/// 모든 코스의 카드·상세·말풍선에서 씁니다(사진 대신). (계산: route.dart shapeDrawing)
class CourseShapeView extends StatelessWidget {
  const CourseShapeView({super.key, required this.shape, this.oreums = const [], this.showNames = false, required this.label});

  final List<Pt> shape;
  final List<ViaOreum> oreums;
  final bool showNames; // 큰 그림(상세)에서만 오름 이름을 적습니다
  final String label; // 화면 읽기용 이름

  @override
  Widget build(BuildContext context) {
    final names = oreums.map((o) => o.name).join(', ');
    return Semantics(
      label: '$label 코스 모양${names.isEmpty ? '' : ' (지나는 오름: $names)'}',
      image: true,
      child: Container(
        color: AppColors.primarySoft,
        alignment: Alignment.center,
        child: AspectRatio(
          aspectRatio: 1,
          child: CustomPaint(painter: _ShapePainter(shape, oreums, showNames)),
        ),
      ),
    );
  }
}

class _ShapePainter extends CustomPainter {
  _ShapePainter(this.shape, this.oreums, this.showNames);
  final List<Pt> shape;
  final List<ViaOreum> oreums;
  final bool showNames;

  @override
  void paint(Canvas canvas, Size size) {
    final g = shapeDrawing(shape, pad: showNames ? 14 : 12, oreums: oreums);
    if (g == null) return;
    final k = size.width / 100; // 100칸 좌표 → 실제 크기
    final path = Path()..moveTo(g.line.first.$1 * k, g.line.first.$2 * k);
    for (final p in g.line.skip(1)) {
      path.lineTo(p.$1 * k, p.$2 * k);
    }
    Paint stroke(Color c, double w) => Paint()
      ..color = c
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * k
      ..strokeJoin = StrokeJoin.round
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(path, stroke(AppColors.surface, 6)); // 길 둘레 테두리는 카드 색 (어두운 화면에서도 이름이 읽히게)
    canvas.drawPath(path, stroke(AppColors.primary, 3));

    // 지나는 오름 ▲ (+ 이름)
    final r = (showNames ? 4.0 : 5.0) * k;
    for (final o in g.oreums) {
      final x = o.x * k, y = o.y * k;
      final tri = Path()
        ..moveTo(x, y - r)
        ..lineTo(x + r, y + r * 0.7)
        ..lineTo(x - r, y + r * 0.7)
        ..close();
      canvas.drawPath(tri, Paint()..color = AppColors.oreum);
      canvas.drawPath(tri, stroke(AppColors.surface, 1.5));
      if (showNames) {
        final tp = TextPainter(
          text: TextSpan(
            text: o.name,
            style: TextStyle(
              fontFamily: 'Pretendard',
              fontSize: 4.5 * k,
              fontWeight: FontWeight.w700,
              color: AppColors.ink,
              shadows: [Shadow(color: AppColors.surface, blurRadius: 3)],
            ),
          ),
          textDirection: TextDirection.ltr,
        )..layout();
        tp.paint(canvas, Offset(x - tp.width / 2, y + 7 * k));
      }
    }

    // 출발점: 감귤색 고리 (오름에서 출발해도 고리 안에 ▲ 가 보이게 속을 비움)
    final start = Offset(g.line.first.$1 * k, g.line.first.$2 * k);
    final ring = (showNames ? 6.0 : 7.0) * k;
    canvas.drawCircle(start, ring, stroke(AppColors.surface, 4));
    canvas.drawCircle(start, ring, stroke(AppColors.accent, 2.2));
  }

  @override
  bool shouldRepaint(covariant _ShapePainter old) => old.shape != shape || old.oreums != oreums || old.showNames != showNames;
}
