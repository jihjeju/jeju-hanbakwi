import 'dart:async';

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_scope.dart';
import '../compass.dart';
import '../controllers/run_controller.dart';
import '../locate.dart';
import '../models/course.dart';
import '../run.dart';
import '../run_device.dart';
import '../format.dart' show directionsUrl, formatDistance, shortLabel;
import '../theme.dart';
import '../widgets/nav_run_map.dart';
import '../widgets/run_map.dart';

/// 달리기 기록 화면: 지도(코스 선 + 내가 달린 선) · 거리 · 시간 · 페이스 · 일시정지/끝내기 → 끝내면 요약.
/// 위치 흐름(track)·음성/진동(device)은 테스트에서 가짜로 바꿔 넣을 수 있게 받습니다(없으면 휴대폰 것).
class RunScreen extends StatefulWidget {
  const RunScreen({super.key, required this.course, this.track, this.device, this.compass, this.autoStart = true});

  final Course course;
  final TrackFn? track;
  final RunDevice? device;
  final CompassFn? compass;
  final bool autoStart; // 화면이 열리면 바로 GPS 를 잡기 시작

  @override
  State<RunScreen> createState() => _RunScreenState();
}

class _RunScreenState extends State<RunScreen> {
  RunController? _c;
  bool _follow = true;
  Timer? _refollow;

  /// 내비 보기에서 지도를 손으로 옮긴 뒤 이만큼 손대지 않으면 내 자리로 돌아감 (달리면서 단추를 누르기 어려워서)
  static const refollowAfter = Duration(seconds: 10);

  void _setFollow(bool v) {
    _refollow?.cancel();
    if (!v && _c!.navView) {
      _refollow = Timer(refollowAfter, () {
        if (mounted) setState(() => _follow = true);
      });
    }
    setState(() => _follow = v);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_c != null) return;
    final marks = AppScope.of(context).marks;
    _c = RunController(
      course: widget.course,
      track: widget.track ?? deviceTrack,
      device: widget.device ?? DeviceRunDevice(),
      // 가짜 위치로 시험할 때는 휴대폰 나침반도 쓰지 않음 (시험 환경엔 센서가 없어 오류가 남)
      compass: widget.compass ?? (widget.track == null ? deviceCompass : null),
      onCompleted: marks.markRan, // 완주하면 ✓ 완주 → 내 코스 배지 · 지도 왕관에 바로 반영
    );
    if (widget.autoStart) _c!.startRun();
  }

  @override
  void dispose() {
    _refollow?.cancel();
    _c?.dispose();
    super.dispose();
  }

  /// 달리는 중에 뒤로 가면 기록이 사라지지 않게 먼저 묻기
  Future<void> _confirmFinish() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('달리기를 끝낼까요?'),
        content: const Text('지금까지의 기록으로 요약을 보여 드려요.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('계속 달리기')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('끝내기')),
        ],
      ),
    );
    if (ok == true) _c!.finish();
  }

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    return ListenableBuilder(
      listenable: c,
      builder: (context, _) {
        final active = c.phase == RunPhase.running || c.phase == RunPhase.paused;
        return PopScope(
          canPop: !active,
          onPopInvokedWithResult: (didPop, _) {
            if (!didPop) _confirmFinish();
          },
          child: Scaffold(
            appBar: AppBar(
              title: Text(
                c.phase == RunPhase.finished ? '달리기 기록' : '달리기 · ${widget.course.name}${_shortTail(widget.course)}',
                overflow: TextOverflow.ellipsis,
              ),
              actions: [
                if (c.phase != RunPhase.finished)
                  IconButton(
                    tooltip: c.voiceOn ? '음성 안내 끄기' : '음성 안내 켜기',
                    icon: Icon(c.voiceOn ? Icons.volume_up : Icons.volume_off),
                    onPressed: c.toggleVoice,
                  ),
              ],
            ),
            body: c.phase == RunPhase.finished ? _Summary(c: c) : _Running(c: c, follow: _follow, setFollow: _setFollow),
          ),
        );
      },
    );
  }
}

class _Running extends StatelessWidget {
  const _Running({required this.c, required this.follow, required this.setFollow});
  final RunController c;
  final bool follow;
  final ValueChanged<bool> setFollow;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Expanded(
          child: Stack(
            children: [
              Positioned.fill(
                // 내비 보기는 내 자리가 잡힌 뒤부터 (그 전엔 어디를 향할지 몰라 코스 전체를 평면으로)
                child: c.navView && c.me != null
                    ? NavRunMap(
                        path: c.course.path,
                        segments: c.segments,
                        me: c.me!,
                        heading: c.heading,
                        pathIndex: c.pathIndex,
                        follow: follow,
                        onUserMove: () => setFollow(false),
                      )
                    : RunMap(path: c.course.path, segments: c.segments, me: c.me, heading: c.heading, follow: follow, onUserMove: () => setFollow(false)),
              ),
              Positioned(
                left: 12,
                right: 12,
                top: 12,
                child: Column(
                  children: [
                    // 코스에서 먼 곳에서 시작: 기록은 이미 하는 중, 코스까지 거리와 길 안내만
                    if (c.toCourseM != null)
                      _Banner(
                        icon: Icons.near_me,
                        text: '코스까지 ${formatDistance(c.toCourseM!)}\n${finishHint(c.course.shortKm)}',
                        color: AppColors.stoneDark,
                        action: TextButton(
                          style: TextButton.styleFrom(foregroundColor: Colors.white),
                          onPressed: () => launchUrl(Uri.parse(directionsUrl(c.course.name, c.course.startLat, c.course.startLng)), mode: LaunchMode.externalApplication),
                          child: const Text('출발점 길 안내'),
                        ),
                      ),
                    if (c.offCourse)
                      _Banner(icon: Icons.wrong_location, text: '코스를 벗어났어요', color: AppColors.hard),
                    if (c.gpsWarning != null) ...[
                      const SizedBox(height: 6),
                      _Banner(icon: Icons.gps_off, text: c.gpsWarning!, color: AppColors.stoneDark),
                    ],
                  ],
                ),
              ),
              Positioned(
                left: 12,
                bottom: 12,
                child: FilledButton.tonalIcon(
                  onPressed: () {
                    c.toggleView();
                    setFollow(true); // 평면으로 바꾸면 내 자리부터 보이게
                  },
                  icon: Icon(c.navView ? Icons.map_outlined : Icons.navigation),
                  label: Text(c.navView ? '평면 보기' : '내비 보기'),
                ),
              ),
              if (!follow && c.me != null)
                Positioned(
                  right: 12,
                  bottom: 12,
                  child: FloatingActionButton.small(
                    tooltip: '내 위치 따라가기',
                    onPressed: () => setFollow(true),
                    child: const Icon(Icons.my_location),
                  ),
                ),
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(formatRunKm(c.distance), style: const TextStyle(fontSize: 44, fontWeight: FontWeight.w800, height: 1.1)),
                Text(lapText(c.lapRatio, c.course.shortKm), style: TextStyle(fontSize: 13, color: AppColors.muted, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                Row(
                  children: [
                    _Stat(label: '시간', value: formatClock(c.elapsed)),
                    _Stat(label: '현재 페이스', value: formatRunPace(c.pace)),
                    _Stat(label: '평균 페이스', value: formatRunPace(c.avgPace)),
                  ],
                ),
                const SizedBox(height: 12),
                _Controls(c: c),
                if (c.error != null) ...[
                  const SizedBox(height: 8),
                  Text(c.error!, textAlign: TextAlign.center, style: TextStyle(color: AppColors.hard, fontWeight: FontWeight.w700)),
                ],
                const SizedBox(height: 8),
                Text(
                  '화면을 끄거나 앱을 내려도 계속 기록해요(알림 줄에 "달리기 기록 중"이 보여요). 휴대폰은 주머니에 넣고 달리세요. '
                  '1km 마다 음성으로 알려 주고, 코스에서 50m 넘게 벗어나면 진동으로 알려요.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 11, color: AppColors.muted),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _Controls extends StatelessWidget {
  const _Controls({required this.c});
  final RunController c;

  @override
  Widget build(BuildContext context) {
    final big = FilledButton.styleFrom(minimumSize: const Size.fromHeight(52));
    final outline = OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52));
    switch (c.phase) {
      case RunPhase.ready:
        return FilledButton.icon(style: big, onPressed: c.startRun, icon: const Icon(Icons.directions_run), label: Text(c.error == null ? '달리기 시작' : '다시 시도'));
      case RunPhase.starting:
        return Row(
          children: [
            const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
            const SizedBox(width: 10),
            const Expanded(child: Text('GPS 를 잡는 중이에요...', style: TextStyle(fontWeight: FontWeight.w700))),
            TextButton(onPressed: c.finish, child: const Text('취소')),
          ],
        );
      case RunPhase.running:
      case RunPhase.paused:
        final paused = c.phase == RunPhase.paused;
        return Row(
          children: [
            Expanded(
              child: paused
                  ? FilledButton.icon(style: big, onPressed: c.resume, icon: const Icon(Icons.play_arrow), label: const Text('다시 시작'))
                  : OutlinedButton.icon(style: outline, onPressed: c.pause, icon: const Icon(Icons.pause), label: const Text('일시정지')),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton.icon(
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52), backgroundColor: AppColors.hard),
                onPressed: c.finish,
                icon: const Icon(Icons.stop),
                label: const Text('끝내기'),
              ),
            ),
          ],
        );
      case RunPhase.finished:
        return const SizedBox.shrink();
    }
  }
}

/// 끝낸 뒤 요약: 완주 여부 · 거리 · 시간 · 평균 페이스 · 달린 길
class _Summary extends StatelessWidget {
  const _Summary({required this.c});
  final RunController c;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: c.completed ? AppColors.primarySoft : AppColors.surface,
            borderRadius: BorderRadius.circular(AppRadius.card),
            border: Border.all(color: c.completed ? AppColors.primary : AppColors.line),
          ),
          child: Row(
            children: [
              Icon(c.completed ? Icons.check_circle : Icons.flag_outlined, color: c.completed ? AppColors.primary : AppColors.muted, size: 32),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  runResultText(completed: c.completed, lapRatio: c.lapRatio, shortKm: c.course.shortKm),
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            _Stat(label: '거리', value: formatRunKm(c.distance), big: true),
            _Stat(label: '시간', value: formatClock(c.elapsed), big: true),
            _Stat(label: '평균 페이스', value: formatRunPace(c.avgPace), big: true),
          ],
        ),
        const SizedBox(height: 12),
        ClipRRect(
          borderRadius: BorderRadius.circular(AppRadius.card),
          child: SizedBox(height: 300, child: RunMap(path: c.course.path, segments: c.segments, me: c.me)),
        ),
        const SizedBox(height: 16),
        FilledButton(
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('코스로 돌아가기'),
        ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value, this.big = false});
  final String label;
  final String value;
  final bool big;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(label, style: TextStyle(fontSize: 12, color: AppColors.muted)),
          const SizedBox(height: 2),
          Text(value, style: TextStyle(fontSize: big ? 20 : 18, fontWeight: FontWeight.w800)),
        ],
      ),
    );
  }
}

class _Banner extends StatelessWidget {
  const _Banner({required this.icon, required this.text, required this.color, this.action});
  final IconData icon;
  final String text;
  final Color color;
  final Widget? action; // 오른쪽 끝 단추 (예: 출발점 길 안내)

  @override
  Widget build(BuildContext context) {
    return Material(
      color: color,
      elevation: 3,
      borderRadius: BorderRadius.circular(12),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        child: Row(
          children: [
            Icon(icon, color: Colors.white),
            const SizedBox(width: 10),
            Expanded(child: Text(text, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 15))),
            ?action,
          ],
        ),
      ),
    );
  }
}

/// 줄인 코스면 제목 뒤에 " (3km 왕복)"
String _shortTail(Course course) => course.shortKm == null ? '' : ' (${shortLabel(course.shortKm!)})';
