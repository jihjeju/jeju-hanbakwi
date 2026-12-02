// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
import 'package:flutter/foundation.dart' show ValueListenable;
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../motion.dart';
import '../theme.dart';

/// 불러오는 중일 때 화면 오른쪽 아래에 나오는 검정 달리는 사람(비상구 표지 같은 모양, 통통 뜀, 계산: motion.dart runnerBob).
/// [pending] 은 서버를 기다리는 요청 수(ApiClient.pending). 아주 짧은 기다림에는 깜빡이지 않도록
/// [delay] 동안 계속 기다릴 때만 나타납니다. 앱 전체 위에 겹쳐 그립니다(app.dart 의 MaterialApp.builder).
class RunningIndicator extends StatefulWidget {
  const RunningIndicator({super.key, required this.pending, this.delay = const Duration(milliseconds: 250)});

  final ValueListenable<int> pending;
  final Duration delay;

  @override
  State<RunningIndicator> createState() => _RunningIndicatorState();
}

class _RunningIndicatorState extends State<RunningIndicator> with SingleTickerProviderStateMixin {
  late final AnimationController _run = AnimationController(vsync: this, duration: const Duration(milliseconds: 700));
  bool _visible = false;
  int _token = 0; // 나타나기를 기다리는 동안 다 끝나면 나타나지 않게

  @override
  void initState() {
    super.initState();
    widget.pending.addListener(_onPending);
    _onPending();
  }

  void _onPending() {
    final busy = widget.pending.value > 0;
    final token = ++_token;
    if (busy && !_visible) {
      Future<void>.delayed(widget.delay, () {
        if (!mounted || token != _token || widget.pending.value == 0) return;
        setState(() => _visible = true);
        _run.repeat();
      });
    } else if (!busy && _visible) {
      setState(() => _visible = false);
      _run.stop();
    }
  }

  @override
  void dispose() {
    widget.pending.removeListener(_onPending);
    _run.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: AnimatedOpacity(
        opacity: _visible ? 1 : 0,
        duration: const Duration(milliseconds: 200),
        child: Semantics(
          label: '불러오는 중',
          liveRegion: true,
          child: Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(
              color: AppColors.surface,
              shape: BoxShape.circle,
              border: Border.all(color: AppColors.line),
              boxShadow: const [BoxShadow(color: Color(0x22000000), blurRadius: 8, offset: Offset(0, 2))],
            ),
            alignment: Alignment.center,
            child: AnimatedBuilder(
              animation: _run,
              builder: (context, child) {
                final b = runnerBob(_run.value);
                return Transform.translate(offset: Offset(0, b.dy), child: Transform.rotate(angle: b.tilt, child: child));
              },
              // 비상구 표지처럼 온통 검정인 달리는 사람(그림 글꼴의 directions_run, 오른쪽으로 달림).
              // 색 그림 이모지(달리는 사람 이모지)는 기기마다 모양·색이 달라서 쓰지 않음
              child: const Icon(Icons.directions_run, size: 32, color: Colors.black),
            ),
          ),
        ),
      ),
    );
  }
}
