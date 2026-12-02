// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../brand.dart';
import '../motion.dart';
import '../theme.dart';

/// 앱을 켤 때마다 처음 보이는 화면: 흰 바탕 가운데 로고(산) + 그 아래 "제주오름".
/// 글자가 물결처럼 부드럽게 한 글자씩 계단을 오른 뒤 다시 물결치듯 한 줄로 정렬하고(계산: motion.dart stairStep), 끝나면 [next] 로 넘어갑니다.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key, required this.next, this.duration = const Duration(milliseconds: 2200), this.hold = const Duration(milliseconds: 450)});

  final Widget next; // 다음 화면(아래 탭이 있는 첫 화면)
  final Duration duration; // 움직임 길이
  final Duration hold; // 다 움직인 뒤 잠깐 보여 주는 시간

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: widget.duration)..forward().whenComplete(_goNext);

  Future<void> _goNext() async {
    await Future<void>.delayed(widget.hold);
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      PageRouteBuilder<void>(
        transitionDuration: const Duration(milliseconds: 350),
        pageBuilder: (_, _, _) => widget.next,
        transitionsBuilder: (_, animation, _, child) => FadeTransition(opacity: animation, child: child),
      ),
    );
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final letters = Brand.name.characters.toList();
    return Scaffold(
      backgroundColor: Colors.white,
      body: Center(
        child: AnimatedBuilder(
          animation: _c,
          builder: (context, _) {
            final t = _c.value;
            final logo = Curves.easeOutBack.transform((t / 0.3).clamp(0.0, 1.0));
            return Semantics(
              label: Brand.name,
              excludeSemantics: true,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // 로고: 살짝 커지며 나타남
                  Opacity(
                    opacity: (t / 0.2).clamp(0.0, 1.0),
                    child: Transform.scale(scale: 0.6 + 0.4 * logo, child: const Icon(Icons.terrain, size: 132, color: AppColors.primary)),
                  ),
                  const SizedBox(height: 20),
                  // 이름: 글자마다 계단 한 칸씩 위로 올랐다가(마지막 글자가 가장 높음) 끝에 한 줄로 정렬
                  SizedBox(
                    height: 60 + stairRise * letters.length,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        for (var i = 0; i < letters.length; i++)
                          Builder(builder: (context) {
                            final s = stairStep(i, letters.length, t);
                            return Opacity(
                              opacity: s.opacity,
                              child: Transform.translate(
                                offset: Offset(0, s.dy),
                                child: Text(
                                  letters[i],
                                  style: const TextStyle(fontSize: 50, fontWeight: FontWeight.w800, color: AppColors.primary, height: 1.1),
                                ),
                              ),
                            );
                          }),
                      ],
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
