// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../theme.dart';

/// 동그란 프로필 그림: 직접 그린 단순한 제주 일러스트 11개(웹 components/JejuAvatar.tsx 와 같은 그림, 남의 그림을 쓰지 않음).
/// 이름 목록은 profile.dart 의 avatarChoices. 고르기 전(null)이면 사람 모양.
class JejuAvatar extends StatelessWidget {
  const JejuAvatar({super.key, required this.avatar, this.size = 36});

  final String? avatar;
  final double size;

  @override
  Widget build(BuildContext context) {
    if (avatar == null) {
      return CircleAvatar(
        radius: size / 2,
        backgroundColor: AppColors.primarySoft,
        child: Icon(Icons.person, size: size * 0.55, color: AppColors.primary),
      );
    }
    return ClipOval(
      child: CustomPaint(size: Size.square(size), painter: _AvatarPainter(avatar!)),
    );
  }
}

/// 웹 SVG 와 같은 48×48 좌표로 그립니다.
class _AvatarPainter extends CustomPainter {
  _AvatarPainter(this.id);
  final String id;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 48);
    canvas.drawRect(const Rect.fromLTWH(0, 0, 48, 48), _fill(AppColors.primarySoft));
    switch (id) {
      case 'dolharubang':
        final stone = _fill(AppColors.stone), dark = _fill(AppColors.stoneDark), white = _fill(Colors.white);
        canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(14, 14, 20, 30), const Radius.circular(9)), stone);
        canvas.drawPath(Path()..moveTo(12, 17)..quadraticBezierTo(24, 2, 36, 17)..close(), dark);
        for (final x in [19.5, 28.5]) {
          canvas.drawCircle(Offset(x, 22), 3, white);
          canvas.drawCircle(Offset(x, 22), 1.4, dark);
        }
        canvas.drawOval(Rect.fromCenter(center: const Offset(24, 28), width: 6, height: 7), dark);
        canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(16, 34, 16, 3), const Radius.circular(1.5)), dark);
        canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(17, 38.5, 14, 3), const Radius.circular(1.5)), dark);
      case 'hallabong':
        final orange = _fill(AppColors.accent);
        canvas.drawCircle(const Offset(24, 29), 14, orange);
        canvas.drawCircle(const Offset(24, 15), 5.5, orange);
        canvas.drawPath(Path()..moveTo(24, 10)..quadraticBezierTo(30, 4, 35, 8)..quadraticBezierTo(30, 12, 24, 10)..close(), _fill(AppColors.primary));
        canvas.drawOval(Rect.fromCenter(center: const Offset(18, 24), width: 6, height: 9), _fill(Colors.white, 0.35));
      case 'tangerine':
        canvas.drawOval(Rect.fromCenter(center: const Offset(24, 28), width: 30, height: 26), _fill(AppColors.accent));
        canvas.drawPath(Path()..moveTo(24, 15)..quadraticBezierTo(16, 8, 10, 12)..quadraticBezierTo(16, 18, 24, 15)..close(), _fill(AppColors.primary));
        canvas.drawPath(Path()..moveTo(24, 15)..quadraticBezierTo(32, 7, 39, 11)..quadraticBezierTo(32, 18, 24, 15)..close(), _fill(AppColors.primaryDark));
        canvas.drawCircle(const Offset(24, 15.5), 1.8, _fill(AppColors.primaryDark));
        canvas.drawOval(Rect.fromCenter(center: const Offset(17.5, 25), width: 6, height: 8), _fill(Colors.white, 0.35));
      case 'haenyeo':
        canvas.drawPath(_wave(35, 3)..lineTo(48, 48)..lineTo(0, 48)..close(), _fill(AppColors.sea));
        canvas.drawCircle(const Offset(19, 24), 11, _fill(AppColors.stoneDark));
        canvas.drawOval(Rect.fromCenter(center: const Offset(19, 27), width: 14, height: 12), _fill(AppColors.skin));
        final goggles = RRect.fromRectAndRadius(const Rect.fromLTWH(11.5, 19.5, 15, 6.5), const Radius.circular(3.2));
        canvas.drawRRect(goggles, _fill(AppColors.sea));
        canvas.drawRRect(goggles, _stroke(Colors.white, 1.2));
        canvas.drawCircle(const Offset(36, 36), 7, _fill(AppColors.accent));
        canvas.drawLine(const Offset(29.5, 36), const Offset(42.5, 36), _stroke(Colors.white, 1.5));
        canvas.drawPath(_wave(40, 3), _stroke(Colors.white, 1.2, 0.6));
      case 'pony':
        canvas.drawPath(
          Path()
            ..moveTo(13, 44)
            ..lineTo(17, 28)
            ..quadraticBezierTo(16, 15, 27, 12)
            ..lineTo(30, 6)
            ..lineTo(32, 12)
            ..quadraticBezierTo(37, 15, 38, 21)
            ..lineTo(41, 30)
            ..quadraticBezierTo(42, 35, 37, 34)
            ..lineTo(31, 31)
            ..lineTo(29, 44)
            ..close(),
          _fill(AppColors.oreum),
        );
        canvas.drawPath(
          Path()
            ..moveTo(27, 12)
            ..quadraticBezierTo(18, 14, 16, 26)
            ..lineTo(13, 36)
            ..quadraticBezierTo(11, 24, 15, 17)
            ..quadraticBezierTo(20, 11, 27, 12)
            ..close(),
          _fill(AppColors.stoneDark),
        );
        canvas.drawCircle(const Offset(32, 20), 1.8, _fill(Colors.white));
        canvas.drawCircle(const Offset(38.5, 31), 1, _fill(AppColors.stoneDark));
      case 'camellia':
        canvas.drawPath(Path()..moveTo(8, 40)..quadraticBezierTo(14, 28, 24, 30)..quadraticBezierTo(16, 36, 8, 40)..close(), _fill(AppColors.primary));
        canvas.drawPath(Path()..moveTo(40, 40)..quadraticBezierTo(34, 28, 24, 30)..quadraticBezierTo(32, 36, 40, 40)..close(), _fill(AppColors.primaryDark));
        canvas.save();
        for (var i = 0; i < 5; i++) {
          canvas.drawCircle(const Offset(24, 14), 7, _fill(AppColors.camellia));
          _rotateAround(canvas, 72, 24, 22);
        }
        canvas.restore();
        canvas.drawCircle(const Offset(24, 22), 4.5, _fill(AppColors.crown));
      case 'hallasan':
        canvas.drawOval(Rect.fromCenter(center: const Offset(12, 13), width: 12, height: 6), _fill(Colors.white, 0.8));
        canvas.drawPath(Path()..moveTo(3, 42)..lineTo(19, 16)..quadraticBezierTo(24, 11, 29, 16)..lineTo(45, 42)..close(), _fill(AppColors.primary));
        canvas.drawPath(
          Path()
            ..moveTo(15.5, 22)
            ..lineTo(19, 16)
            ..quadraticBezierTo(24, 11, 29, 16)
            ..lineTo(32.5, 22)
            ..quadraticBezierTo(28, 19.5, 24, 22)
            ..quadraticBezierTo(20, 19.5, 15.5, 22)
            ..close(),
          _fill(Colors.white),
        );
        canvas.drawOval(Rect.fromCenter(center: const Offset(24, 15.5), width: 6, height: 2.4), _fill(AppColors.sea));
      case 'seongsan':
        canvas.drawCircle(const Offset(35, 14), 6, _fill(AppColors.accent));
        canvas.drawPath(
          Path()..addPolygon(const [Offset(5, 37), Offset(11, 22), Offset(15, 24), Offset(19, 19), Offset(24, 22), Offset(29, 19), Offset(33, 24), Offset(37, 22), Offset(43, 37)], true),
          _fill(AppColors.primaryDark),
        );
        canvas.drawRect(const Rect.fromLTWH(0, 36, 48, 12), _fill(AppColors.sea));
        final foam = _stroke(Colors.white, 1.2, 0.7);
        for (final (x, y) in [(4.0, 41.0), (20.0, 43.0), (34.0, 41.0)]) {
          canvas.drawPath(Path()..moveTo(x, y)..quadraticBezierTo(x + 4, y - 2, x + 8, y), foam);
        }
      case 'canola':
        final stem = _stroke(AppColors.primary, 2.2);
        canvas.drawLine(const Offset(14, 44), const Offset(14, 26), stem);
        canvas.drawLine(const Offset(24, 44), const Offset(24, 18), stem);
        canvas.drawLine(const Offset(34, 44), const Offset(34, 28), stem);
        final leaf = _stroke(AppColors.primary, 2);
        canvas.drawPath(Path()..moveTo(24, 34)..quadraticBezierTo(30, 30, 33, 33), leaf);
        canvas.drawPath(Path()..moveTo(14, 36)..quadraticBezierTo(9, 33, 7, 35), leaf);
        for (final (x, y) in [(14.0, 24.0), (24.0, 15.0), (34.0, 26.0)]) {
          for (final (dx, dy) in [(0.0, -3.5), (3.5, 0.0), (0.0, 3.5), (-3.5, 0.0)]) {
            canvas.drawCircle(Offset(x + dx, y + dy), 3.3, _fill(AppColors.crown));
          }
          canvas.drawCircle(Offset(x, y), 1.8, _fill(AppColors.accent));
        }
      case 'dolphin':
        final sea = _fill(AppColors.sea);
        canvas.drawPath(
          Path()
            ..moveTo(9, 31)
            ..cubicTo(12, 18, 26, 11, 37, 15)
            ..lineTo(44, 15)
            ..lineTo(39, 19)
            ..cubicTo(35, 20, 31, 23, 28, 27)
            ..lineTo(30, 33)
            ..lineTo(24, 29)
            ..cubicTo(19, 31, 14, 32, 9, 31)
            ..close(),
          sea,
        );
        canvas.drawPath(Path()..moveTo(22, 15)..lineTo(27, 8)..lineTo(28, 15)..close(), sea);
        final tail = _stroke(AppColors.sea, 3);
        canvas.drawLine(const Offset(9, 31), const Offset(4, 27), tail);
        canvas.drawLine(const Offset(9, 31), const Offset(5, 35), tail);
        canvas.drawCircle(const Offset(35, 17), 1.2, _fill(Colors.white));
        canvas.drawPath(
          Path()
            ..moveTo(2, 41)
            ..quadraticBezierTo(8, 37, 14, 41)
            ..quadraticBezierTo(20, 45, 26, 41)
            ..quadraticBezierTo(32, 37, 38, 41)
            ..quadraticBezierTo(44, 45, 48, 41),
          _stroke(AppColors.sea, 2, 0.6),
        );
      case 'blackpig':
        final dark = _fill(AppColors.stoneDark);
        canvas.drawPath(Path()..addPolygon(const [Offset(12, 16), Offset(10, 6), Offset(20, 12)], true), dark);
        canvas.drawPath(Path()..addPolygon(const [Offset(36, 16), Offset(38, 6), Offset(28, 12)], true), dark);
        canvas.drawCircle(const Offset(24, 27), 15, dark);
        canvas.drawCircle(const Offset(18, 23), 1.8, _fill(Colors.white));
        canvas.drawCircle(const Offset(30, 23), 1.8, _fill(Colors.white));
        canvas.drawOval(Rect.fromCenter(center: const Offset(24, 32), width: 14, height: 10), _fill(AppColors.stone));
        canvas.drawOval(Rect.fromCenter(center: const Offset(21.5, 32), width: 2.8, height: 4), dark);
        canvas.drawOval(Rect.fromCenter(center: const Offset(26.5, 32), width: 2.8, height: 4), dark);
    }
  }

  /// 0~48 까지 출렁이는 물결 선 (높이 y, 출렁임 h)
  static Path _wave(double y, double h) {
    final p = Path()..moveTo(0, y);
    for (var x = 0.0; x < 48; x += 12) {
      p.quadraticBezierTo(x + 6, x % 24 == 0 ? y - h : y + h, x + 12, y);
    }
    return p;
  }

  static void _rotateAround(Canvas c, double deg, double x, double y) {
    c.translate(x, y);
    c.rotate(deg * 3.141592653589793 / 180);
    c.translate(-x, -y);
  }

  static Paint _fill(Color c, [double opacity = 1]) => Paint()..color = c.withValues(alpha: opacity);

  static Paint _stroke(Color c, double width, [double opacity = 1]) => Paint()
    ..color = c.withValues(alpha: opacity)
    ..style = PaintingStyle.stroke
    ..strokeWidth = width
    ..strokeCap = StrokeCap.round;

  @override
  bool shouldRepaint(_AvatarPainter old) => old.id != id;
}
