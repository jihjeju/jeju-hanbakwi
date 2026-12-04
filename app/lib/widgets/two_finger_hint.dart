import 'dart:async';

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';

import '../brand.dart';
import '../theme.dart';

/// 스크롤되는 화면 안 지도의 손짓: 한 손가락 끌기는 화면 스크롤에 양보하고(지도가 화면을 크게 차지해
/// 아래로 내리려다 지도만 끌리던 문제), 지도는 두 손가락으로 벌리고 옮겨서 움직입니다. 돌리기는 끔.
const mapInScrollInteraction = InteractionOptions(
  flags: InteractiveFlag.all & ~InteractiveFlag.rotate & ~InteractiveFlag.drag,
);

/// 지도 위를 한 손가락으로 끌면 "두 손가락으로 움직여요" 를 잠깐 보여 줍니다. FlutterMap 의 children 맨 끝에 넣습니다.
/// 손가락을 가로채지 않아서(지켜보기만) 화면 스크롤·번호 누르기는 그대로 됩니다.
class TwoFingerHint extends StatefulWidget {
  const TwoFingerHint({super.key});

  @override
  State<TwoFingerHint> createState() => _TwoFingerHintState();
}

class _TwoFingerHintState extends State<TwoFingerHint> {
  final _down = <int, Offset>{}; // 화면에 닿은 손가락: 번호 → 처음 닿은 자리
  bool _show = false;
  Timer? _timer;

  void _set(bool show) {
    if (_show != show && mounted) setState(() => _show = show);
  }

  void _flash() {
    _set(true);
    _timer?.cancel();
    _timer = Timer(const Duration(milliseconds: 1200), () => _set(false));
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Listener(
      behavior: HitTestBehavior.translucent,
      onPointerDown: (e) {
        _down[e.pointer] = e.position;
        if (_down.length > 1) _set(false); // 두 손가락이면 지도를 움직이는 중
      },
      onPointerMove: (e) {
        final start = _down[e.pointer];
        // 살짝 누른 것(번호 고르기)은 빼고, 끌었을 때만
        if (_down.length == 1 && start != null && (e.position - start).distance > 16) _flash();
      },
      onPointerUp: (e) => _down.remove(e.pointer),
      onPointerCancel: (e) => _down.remove(e.pointer),
      child: IgnorePointer(
        child: SizedBox.expand(
          child: AnimatedOpacity(
            opacity: _show ? 1 : 0,
            duration: const Duration(milliseconds: 250),
            child: ColoredBox(
              color: AppColors.stoneDark.withValues(alpha: 0.7),
              child: const Center(
                child: Text(MapHintText.twoFingers, style: TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w700)),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
