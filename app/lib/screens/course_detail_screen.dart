// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_scope.dart';
import '../controllers/course_detail_controller.dart';
import '../controllers/nearby_controller.dart';
import '../format.dart';
import '../profile.dart';
import '../gpx.dart';
import '../config.dart';
import '../models/course.dart';
import '../route.dart';
import '../theme.dart';
import '../widgets/access_info.dart';
import '../widgets/weather_card.dart';
import '../widgets/course_card.dart';
import '../widgets/elevation_chart.dart';
import '../widgets/nearby_card.dart';
import '../widgets/course_actions.dart';
import '../widgets/course_shape.dart';
import '../widgets/offline_save.dart';
import '../widgets/reviews_section.dart';
import '../widgets/route_map.dart';
import '../widgets/short_course_picker.dart';
import '../widgets/state_views.dart';
import 'run_screen.dart';

/// 코스 상세 (웹 /courses/[id] 와 같은 내용):
/// 종류·난이도 → 이름 → 지나는 오름 → 코스 그림(사진은 쓰지 않음) → 숫자 6칸 →
/// 지도(경사도 색 · 1km · 방향 화살표 · 근처 시설 표지) ↔ 높이 그래프 → 길 안내 버튼 → 출발점 근처 → 별점 후기 → 같은 오름의 다른 코스 → 출처
class CourseDetailScreen extends StatefulWidget {
  const CourseDetailScreen({super.key, required this.courseId});
  final int courseId;

  @override
  State<CourseDetailScreen> createState() => _CourseDetailScreenState();
}

class _CourseDetailScreenState extends State<CourseDetailScreen> {
  CourseDetailController? _c;
  NearbyController? _nearby; // 출발점 근처: 코스를 받은 뒤 한 번 만들어 목록 칸과 지도가 함께 봄

  NearbyController _nearbyFor(Course course) =>
      _nearby ??= NearbyController(api: AppScope.of(context).api, lat: course.startLat, lng: course.startLng)..load();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final scope = AppScope.of(context);
    _c ??= CourseDetailController(api: scope.api, courseId: widget.courseId, offline: scope.offline)..load();
  }

  @override
  void dispose() {
    _c?.dispose();
    _nearby?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    return ListenableBuilder(
      listenable: c,
      builder: (context, _) {
        final course = c.course;
        return Scaffold(
          appBar: AppBar(title: Text(course?.name ?? '코스', overflow: TextOverflow.ellipsis)),
          body: c.loading
              ? const LoadingView(message: '코스를 불러오는 중이에요...')
              : course == null
                  ? (c.notFound
                      ? const EmptyView(message: '찾는 코스가 없어요\n주소가 바뀌었거나 없어진 코스예요.')
                      : ErrorView(message: c.error ?? '코스를 불러오지 못했어요', onRetry: c.load))
                  : CenteredBody(maxWidth: 760, child: _Body(c: c, course: course, nearby: _nearbyFor(course))),
        );
      },
    );
  }
}

class _Body extends StatelessWidget {
  const _Body({required this.c, required this.course, required this.nearby});
  final CourseDetailController c;
  final Course course;
  final NearbyController nearby;

  @override
  Widget build(BuildContext context) {
    // 지도 · 숫자 · 높이 그래프 · 달리기 · GPX 는 고른 코스(짧게 달리기를 골랐으면 줄인 왕복)를,
    // 이름 · 출입 · 후기 · 저장 · 근처 시설은 원래 코스를 씀
    final run = c.shown ?? course;
    final short = run.shortKm;
    final runName = short == null ? course.name : '${course.name} (${shortLabel(short)})';
    final hover = c.hoverM;
    final hoverAt = hover == null ? null : pointAt(run.path, hover);
    final me = AppScope.of(context).profile.profile; // 내 정보 (아래 ListenableBuilder 가 바뀌면 다시 그림)
    final stats = [
      ('거리', formatDistance(run.distanceM), true),
      ('예상 시간', formatMinutes(personalMinutes(run.distanceM, run.ascentM, me)), false),
      ('오르막 합계', '${run.ascentM}m', false),
      ('가장 가파른 곳', '${run.maxGrade.toStringAsFixed(run.maxGrade % 1 == 0 ? 0 : 1)}%', false),
      ('칼로리', '${personalKcal(run.distanceM, me)}kcal', false),
      ('지나는 오름', '${course.via.length}곳', false),
    ];
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
      children: [
        // 인터넷이 안 돼 저장본으로 열었음을 맨 위에 알림
        if (c.offlineSavedAt != null) ...[OfflineBanner(savedAt: c.offlineSavedAt!), const SizedBox(height: 10)],
        Row(
          children: [
            Text(kindLabel(course.kind), style: TextStyle(fontSize: 13, color: AppColors.muted)),
            const SizedBox(width: 8),
            DifficultyBadge(value: run.difficulty),
            const SizedBox(width: 6),
            AccessBadge(value: course.access),
          ],
        ),
        const SizedBox(height: 6),
        Text(course.name, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
        const SizedBox(height: 10),
        // ♥ 즐겨찾기 · ✓ 완주 · 공유하기 (이 휴대폰에 저장, 공유는 휴대폰 공유창)
        CourseActions(course: course),
        const SizedBox(height: 10),
        // 짧게 달리기: 거리 · 난이도를 낮춘 왕복 버전 (원래 코스가 충분히 길 때만 후보가 옴)
        if (course.shortOptions.isNotEmpty) ...[
          ShortCoursePicker(
            course: course,
            selectedKm: c.shortKm,
            onSelect: c.chooseShort,
            loading: c.shortLoading,
            error: c.shortError,
          ),
          const SizedBox(height: 10),
        ],
        // 달리기 기록: GPS 로 거리·시간·페이스, 1km 음성 안내, 코스 이탈 알림, 완주하면 ✓ 자동
        FilledButton.icon(
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
          // 줄인 코스를 받는 중이면 원래 코스로 잘못 시작하지 않게 잠시 막음
          onPressed: c.shortLoading
              ? null
              : () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => RunScreen(course: run))),
          icon: const Icon(Icons.directions_run),
          label: Text(short == null ? '달리기 시작' : '달리기 시작 · ${shortLabel(short)}'),
        ),
        const SizedBox(height: 12),
        // 오프라인 저장(코스 + 둘레 지도 타일) — 오름 안처럼 통신이 약한 곳에서 보려고
        OfflineSaveCard(courseId: course.id),
        const SizedBox(height: 10),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            for (final v in course.via)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                decoration: BoxDecoration(color: AppColors.primarySoft, borderRadius: BorderRadius.circular(AppRadius.pill)),
                child: Text(v, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.primary)),
              ),
          ],
        ),
        const SizedBox(height: 12),
        ClipRRect(
          borderRadius: BorderRadius.circular(AppRadius.card),
          child: AspectRatio(aspectRatio: 4 / 3, child: CourseShapeView(shape: run.shape, oreums: course.viaOreums, showNames: true, label: runName)),
        ),
        const SizedBox(height: 12),
        // 달려도 되는지: 자연휴식년제·사유지 등 근거와 출처 (근거가 없으면 "확인 안 됨")
        AccessInfo(access: course.access, notes: course.accessNotes, onOpen: _launch),
        const SizedBox(height: 12),
        // 오늘 달리기 날씨(출발점): 따로 불러와 늦어도 코스 정보는 먼저 보임
        WeatherCard(lat: course.startLat, lng: course.startLng, minutes: personalMinutes(run.distanceM, run.ascentM, me)),
        const SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 3,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 1.35,
          children: [
            for (final (label, value, strong) in stats)
              Card(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(label, style: TextStyle(fontSize: 12, color: AppColors.muted)),
                    const SizedBox(height: 2),
                    Text(
                      value,
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: strong ? 18 : 15,
                        color: strong ? AppColors.primary : AppColors.ink,
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
        const SizedBox(height: 16),
        ClipRRect(
          borderRadius: BorderRadius.circular(AppRadius.card),
          child: SizedBox(
            height: 320,
            child: ListenableBuilder(
              listenable: nearby,
              builder: (context, _) => RouteMap(path: run.path, profile: run.profile, hoverAt: hoverAt, places: nearby.places),
            ),
          ),
        ),
        const SizedBox(height: 8),
        const _Legend(),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('높이 변화', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                const SizedBox(height: 6),
                ElevationChart(profile: run.profile, hoverM: hover, onHover: c.hover),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            FilledButton.icon(
              onPressed: () => _launch(directionsUrl(course.name, course.startLat, course.startLng)),
              icon: const Icon(Icons.navigation, size: 18),
              label: const Text('출발점 길 안내'),
            ),
            OutlinedButton(
              onPressed: () => _launch(osmUrl(course.startLat, course.startLng)),
              child: const Text('OpenStreetMap 에서 보기'),
            ),
            // 가민·애플워치 등에 코스를 넣어 달릴 수 있게 .gpx 파일로 (휴대폰 공유창 → 파일 저장·가민 커넥트 등)
            OutlinedButton.icon(
              onPressed: () => AppScope.of(context).shareFile(
                gpxFileName(runName),
                courseGpx(name: runName, path: run.path, profile: run.profile, url: '${Config.webUrl}/courses/${course.id}'),
              ),
              icon: const Icon(Icons.download, size: 18),
              label: const Text('GPX 내보내기'),
            ),
          ],
        ),
        const SizedBox(height: 12),
        // 출발점 근처 주차장 · 화장실 · 버스 정류장 (따로 불러와 늦어도 코스는 먼저 보임)
        NearbyCard(controller: nearby),
        const SizedBox(height: 10),
        Text(
          '예상 시간·칼로리는 내 페이스·몸무게로 계산해요(오른쪽 위 프로필에서 바꿀 수 있어요). 기본은 1km 6분 30초 + 오르막 20m 마다 1분, 65kg.',
          style: TextStyle(fontSize: 12, color: AppColors.muted),
        ),
        const SizedBox(height: 24),
        // 별점 후기 (목록은 누구나, 쓰기는 로그인한 사람만)
        ReviewsSection(courseId: course.id),
        if (c.others.isNotEmpty) ...[
          const SizedBox(height: 24),
          const Text('같은 오름의 다른 코스', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
          const SizedBox(height: 8),
          for (final o in c.others) ...[
            CourseCard(
              course: o,
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(builder: (_) => CourseDetailScreen(courseId: o.id)),
              ),
            ),
            const SizedBox(height: 10),
          ],
        ],
        const SizedBox(height: 12),
        Text(
          '길 © OpenStreetMap 기여자 (ODbL) · 높이 AWS Terrain Tiles(Mapzen)',
          style: TextStyle(fontSize: 11, color: AppColors.muted),
        ),
      ],
    );
  }

  static Future<void> _launch(String url) => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
}

/// 지도 보는 법: 경사도 색 · 진행 방향 · 1km
class _Legend extends StatelessWidget {
  const _Legend();

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(fontSize: 12, color: AppColors.muted);
    return Wrap(
      spacing: 14,
      runSpacing: 6,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        for (final g in gradeLegend)
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 20,
                height: 6,
                decoration: BoxDecoration(color: toneColor(g.tone), borderRadius: BorderRadius.circular(AppRadius.pill)),
              ),
              const SizedBox(width: 6),
              Text(g.label, style: style),
            ],
          ),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(width: 12, height: 12, child: CustomPaint(painter: ArrowPainter(AppColors.muted, halo: false))),
            SizedBox(width: 6),
            Text('진행 방향', style: style),
          ],
        ),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(width: 36, height: 18, child: KmPin(km: 1)),
            SizedBox(width: 6),
            Text('1km 마다', style: style),
          ],
        ),
      ],
    );
  }
}
