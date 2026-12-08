// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../brand.dart';
import '../widgets/state_views.dart';

/// "제주를 찾아서" 게임(웹)을 앱 안 전체 화면으로 띄웁니다. 바깥 브라우저로 나가지 않아 앱처럼 보여요.
/// 뒤로 가기: 게임 안에서 보스 화면 → 첫 화면으로 먼저 돌아가고, 첫 화면에서 한 번 더 누르면 기준 안내로 나와요.
class GameScreen extends StatefulWidget {
  const GameScreen({super.key, required this.url});

  final String url;

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late final WebViewController _web;
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    // 게임 화면을 넓게 쓰려고 상태 줄·내비게이션 줄을 숨김(화면 가장자리를 밀면 잠깐 나옴). 나갈 때 되돌림
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    _web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted) // 게임이 자바스크립트(Three.js)로 돌아감
      ..setBackgroundColor(Colors.black)
      ..setNavigationDelegate(NavigationDelegate(
        onPageStarted: (_) => setState(() => _loading = true),
        onPageFinished: (_) => setState(() => _loading = false),
        onWebResourceError: (e) {
          // 그림 하나가 안 와도 게임은 됨 — 화면(페이지) 자체를 못 받았을 때만 오류 화면
          if (e.isForMainFrame ?? true) setState(() => _failed = true);
        },
      ))
      ..loadRequest(Uri.parse(widget.url));
  }

  @override
  void dispose() {
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    super.dispose();
  }

  void _retry() {
    setState(() {
      _failed = false;
      _loading = true;
    });
    _web.loadRequest(Uri.parse(widget.url));
  }

  Future<void> _back() async {
    if (!_failed && await _web.canGoBack()) {
      await _web.goBack();
    } else if (mounted) {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: Scaffold(
        // 게임 뒤 바탕만 검정. 오류 화면은 앱 기본 바탕(글자가 보이게)
        backgroundColor: _failed ? null : Colors.black,
        body: _failed
            ? SafeArea(child: ErrorView(message: GameBannerText.loadFailed, onRetry: _retry))
            : Stack(
                children: [
                  WebViewWidget(controller: _web),
                  if (_loading)
                    ColoredBox(
                      color: Theme.of(context).scaffoldBackgroundColor,
                      child: const LoadingView(message: GameBannerText.loading),
                    ),
                ],
              ),
      ),
    );
  }
}
