// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
import 'package:flutter/foundation.dart' show kIsWeb;
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../banner_motion.dart';
import '../brand.dart';
import '../config.dart';
import '../screens/game_screen.dart';
import '../theme.dart';

/// 기준 안내 맨 아래 "제주를 찾아서" 게임 배너. 누르면 게임(웹)을 앱 안 전체 화면(GameScreen)으로 열어요.
/// 크롬에서 돌리는 앱(웹 빌드)은 WebView 가 없어서 새 탭으로 엽니다.
/// 휴대폰은 3:1 그림, 넓은 화면(폭 700 이상)은 4:1 그림.
/// 눌러 보고 싶게 게임 첫 화면처럼 움직임: 제목 둥실 · 머리 끄덕 · 먹구름 꿈틀/번쩍 · 물결 반짝 · 빛 지나감 ·
/// "플레이 하러 가기" 칩 숨쉬기 (계산은 banner_motion.dart, 웹 globals.css 와 같은 결). "움직임 줄이기"를 켜면 멈춤.
class GameBanner extends StatefulWidget {
  const GameBanner({super.key, this.open = _openGame});

  /// 게임 주소를 여는 함수. 테스트에서 바꿔 끼워 어떤 주소로 가는지 확인합니다.
  final Future<bool> Function(BuildContext context, Uri url) open;

  static Future<bool> _openGame(BuildContext context, Uri url) async {
    if (kIsWeb) return launchUrl(url, webOnlyWindowName: '_blank');
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => GameScreen(url: url.toString())));
    return true;
  }

  @override
  State<GameBanner> createState() => _GameBannerState();
}

class _GameBannerState extends State<GameBanner> with SingleTickerProviderStateMixin {
  late final AnimationController _clock =
      AnimationController(vsync: this, duration: const Duration(milliseconds: bannerLoopSeconds * 1000 ~/ 1));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // 기기에서 "움직임 줄이기(애니메이션 끄기)"를 켰으면 멈춘 그림으로
    final still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (still) {
      _clock.stop();
    } else if (!_clock.isAnimating) {
      _clock.repeat();
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  Future<void> _onTap(BuildContext context) async {
    final messenger = ScaffoldMessenger.maybeOf(context);
    var ok = false;
    try {
      ok = await widget.open(context, Uri.parse(GameBannerText.url(Config.webUrl)));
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
        final image = wide ? GameBannerText.wideImage : GameBannerText.mobileImage;
        final pieces = wide ? BannerPieces.wide : BannerPieces.mobile;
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
                  child: LayoutBuilder(
                    builder: (context, art) => AnimatedBuilder(
                      animation: _clock,
                      builder: (context, _) {
                        final pose = _clock.isAnimating ? bannerPose(_clock.value * bannerLoopSeconds) : BannerPose.still;
                        return _BannerArt(image: image, pieces: pieces, pose: pose, size: art.biggest);
                      },
                    ),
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

/// 밑그림 + 오려 움직이는 조각들 + 물결 · 빛 · 칩
class _BannerArt extends StatelessWidget {
  const _BannerArt({required this.image, required this.pieces, required this.pose, required this.size});
  final String image;
  final BannerPieces pieces;
  final BannerPose pose;
  final Size size;

  /// 조각: 그림 전체를 깔고, 가장자리가 흐린 사각형만 보이게 한 뒤 기준점([origin], 그림 비율)을 축으로 움직임
  Widget _piece(BannerPiece p, {required double scale, double turn = 0, double dy = 0, Offset? origin, double flash = 0}) {
    final o = origin ?? Offset(p.left + p.width / 2, p.top + p.height / 2);
    Widget art = Image.asset(image, fit: BoxFit.fill, width: size.width, height: size.height, gaplessPlayback: true);
    if (flash > 0) {
      final k = 1 + 0.6 * flash; // 번쩍: 밝게
      art = ColorFiltered(
        colorFilter: ColorFilter.matrix([k, 0, 0, 0, 0, 0, k, 0, 0, 0, 0, 0, k, 0, 0, 0, 0, 0, 1, 0]),
        child: art,
      );
    }
    art = _feather(_feather(art, p.left, p.width, p.feather, Axis.horizontal), p.top, p.height, p.feather, Axis.vertical);
    final m = Matrix4.identity()
      ..translateByDouble(0, dy * size.height, 0, 1)
      ..rotateZ(turn)
      ..scaleByDouble(scale, scale, 1, 1);
    return Positioned.fill(
      child: Transform(transform: m, origin: Offset(o.dx * size.width, o.dy * size.height), child: art),
    );
  }

  /// 한 방향으로 [start]~[start+len] 만 보이고 양 끝 [f](조각 길이 비율)만큼 흐려지게
  static Widget _feather(Widget child, double start, double len, double f, Axis axis) {
    final e = len * f;
    return ShaderMask(
      blendMode: BlendMode.dstIn,
      shaderCallback: (r) => LinearGradient(
        begin: axis == Axis.horizontal ? Alignment.centerLeft : Alignment.topCenter,
        end: axis == Axis.horizontal ? Alignment.centerRight : Alignment.bottomCenter,
        colors: const [Color(0x00000000), Color(0x00000000), Color(0xFF000000), Color(0xFF000000), Color(0x00000000), Color(0x00000000)],
        stops: [0, start, start + e, start + len - e, start + len, 1],
      ).createShader(r),
      child: child,
    );
  }

  @override
  Widget build(BuildContext context) {
    final sea = pieces.sea;
    final head = pieces.head;
    return Stack(
      fit: StackFit.expand,
      children: [
        Ink.image(image: AssetImage(image), fit: BoxFit.cover),
        _piece(pieces.cloud, scale: pose.cloudScale, turn: pose.cloudTurn, flash: pose.cloudFlash),
        // 바다: 흰 물결 줄이 흐르며 반짝 (가운데만 보이고 가장자리는 흐리게)
        Positioned(
          left: sea.left * size.width,
          top: sea.top * size.height,
          width: sea.width * size.width,
          height: sea.height * size.height,
          child: IgnorePointer(
            child: ShaderMask(
              blendMode: BlendMode.dstIn,
              shaderCallback: (r) => const RadialGradient(colors: [Color(0xFF000000), Color(0x00000000)], stops: [0.4, 1])
                  .createShader(r),
              child: CustomPaint(painter: _WavePainter(pose.seaShift)),
            ),
          ),
        ),
        _piece(head, scale: pose.headScale, turn: pose.headTurn, dy: pose.headDy,
            origin: Offset(head.left + head.width / 2, head.top + head.height)), // 목을 축으로 끄덕
        _piece(pieces.title, scale: pose.titleScale, dy: pose.titleDy),
        // 지나가는 빛
        IgnorePointer(
          child: FractionalTranslation(
            translation: Offset(pose.shineX, 0),
            child: const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment(-1, -0.4),
                  end: Alignment(1, 0.4),
                  colors: [Color(0x00FFFFFF), Color(0x73FFFFFF), Color(0x00FFFFFF)],
                  stops: [0.35, 0.5, 0.65],
                ),
              ),
            ),
          ),
        ),
        Positioned(
          right: 8,
          bottom: 8,
          child: Transform.scale(
            scale: pose.ctaScale,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: AppColors.accent,
                borderRadius: BorderRadius.circular(999),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.accent.withValues(alpha: 0.6 * (1 - pose.ctaGlow)),
                    spreadRadius: 8 * pose.ctaGlow,
                  ),
                ],
              ),
              // 감귤 바탕 위 흰 글자는 흐려서 짙은 글자로 (다크 모드에도 같은 색)
              child: const Text(
                GameBannerText.cta,
                style: TextStyle(color: Color(0xFF1E2A22), fontSize: 12, fontWeight: FontWeight.w700),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// 바다 위 흰 물결 줄 — [shift](0~1) 만큼 옆으로 흘러감
class _WavePainter extends CustomPainter {
  _WavePainter(this.shift);
  final double shift;

  @override
  void paint(Canvas canvas, Size size) {
    for (final (gap, alpha, dir) in const [(26.0, 0.30, 1.0), (40.0, 0.22, -1.0)]) {
      final paint = Paint()
        ..color = Color.fromRGBO(255, 255, 255, alpha)
        ..strokeWidth = 1.6;
      final off = shift * gap * 4 * dir;
      for (var x = -size.width; x < size.width * 2; x += gap) {
        final sx = x + off % (gap * 4);
        canvas.drawLine(Offset(sx, size.height), Offset(sx + size.height * 0.25, 0), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_WavePainter old) => old.shift != shift;
}
