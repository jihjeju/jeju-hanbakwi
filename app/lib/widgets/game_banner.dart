// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
import 'package:flutter/foundation.dart' show kIsWeb;
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../brand.dart';
import '../config.dart';
import '../screens/game_screen.dart';
import '../theme.dart';

/// 기준 안내 맨 아래 "제주를 찾아서" 게임 배너. 누르면 게임(웹)을 앱 안 전체 화면(GameScreen)으로 열어요.
/// 크롬에서 돌리는 앱(웹 빌드)은 WebView 가 없어서 새 탭으로 엽니다.
/// 휴대폰은 3:1 그림, 넓은 화면(폭 700 이상)은 4:1 그림.
class GameBanner extends StatelessWidget {
  const GameBanner({super.key, this.open = _openGame});

  /// 게임 주소를 여는 함수. 테스트에서 바꿔 끼워 어떤 주소로 가는지 확인합니다.
  final Future<bool> Function(BuildContext context, Uri url) open;

  static Future<bool> _openGame(BuildContext context, Uri url) async {
    if (kIsWeb) return launchUrl(url, webOnlyWindowName: '_blank');
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => GameScreen(url: url.toString())));
    return true;
  }

  Future<void> _onTap(BuildContext context) async {
    final messenger = ScaffoldMessenger.maybeOf(context);
    var ok = false;
    try {
      ok = await open(context, Uri.parse(GameBannerText.url(Config.webUrl)));
    } catch (_) {
      ok = false; // 화면을 열지 못한 경우 — 앱이 죽지 않게 안내만
    }
    if (!ok) messenger?.showSnackBar(const SnackBar(content: Text(GameBannerText.openFailed)));
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, box) {
        final wide = box.maxWidth >= 700;
        return Semantics(
          button: true,
          label: GameBannerText.alt,
          excludeSemantics: true,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(AppRadius.card),
            child: Material(
              color: AppColors.surface,
              child: InkWell(
                key: const Key('game-banner'),
                onTap: () => _onTap(context),
                child: AspectRatio(
                  aspectRatio: wide ? 4 : 3,
                  child: Ink.image(
                    image: AssetImage(wide ? GameBannerText.wideImage : GameBannerText.mobileImage),
                    fit: BoxFit.cover,
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
