// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app_scope.dart';
import '../profile.dart';
import '../brand.dart';
import '../controllers/course_marks_controller.dart';
import '../controllers/courses_controller.dart';
import '../controllers/today_controller.dart';
import '../format.dart';
import '../locate.dart';
import '../models/course.dart';
import '../theme.dart';
import '../widgets/course_card.dart';
import '../widgets/course_map.dart';
import '../widgets/home_button.dart';
import '../widgets/profile_widgets.dart';
import '../widgets/course_sheet.dart';
import '../widgets/search_field.dart';
import '../widgets/state_views.dart';
import '../widgets/today_card.dart';
import 'course_detail_screen.dart';

/// 코스 찾기 (웹 첫 화면과 같은 내용):
/// 인사 → 오늘 달리기 좋은 코스(날씨로 고른 3개) → 검색 칸(오름 추천) → 거리 칩 · 난이도 · 정렬 → 지도(번호) → 코스 목록(10개, 더 보기)
/// 지도 번호를 누르면 말풍선 + 그 코스의 길 + 목록이 "고른 코스 + 가까운 10개"로 바뀝니다.
class CoursesScreen extends StatefulWidget {
  const CoursesScreen({super.key, this.recommend = false});

  /// 처음부터 내 맞춤 추천 조건(선호 거리 · 수준 난이도)으로 불러옴 (프로필 메뉴의 "내 맞춤 추천 코스")
  final bool recommend;

  @override
  State<CoursesScreen> createState() => _CoursesScreenState();
}

class _CoursesScreenState extends State<CoursesScreen> {
  CoursesController? _c;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_c == null) {
      final scope = AppScope.of(context);
      _marks = scope.marks..addListener(_onMarks);
      _c = CoursesController(api: scope.api, history: scope.history, fav: scope.marks.fav, locate: scope.locate);
      if (widget.recommend) {
        final rec = recommendedFilters(scope.profile.profile);
        _c!
          ..band = rec.band
          ..difficulty = rec.difficulty;
      }
      _c!.start();
      // 오늘의 코스는 기준 위치(제주시청, 지도 ◎ 를 누르면 내 위치)의 날씨로. 위치가 바뀔 때만 다시 부름
      _today = TodayController(api: scope.api)..load(_c!.lat, _c!.lng);
      _c!.addListener(_onBase);
    }
  }

  TodayController? _today;
  void _onBase() => _today?.load(_c!.lat, _c!.lng);

  CourseMarksController? _marks;

  /// ♥ 를 누르면(이 화면이든 상세든) 목록을 다시 받아 즐겨찾기를 맨 위로
  void _onMarks() => _c?.setFav(_marks!.fav);

  @override
  void dispose() {
    _marks?.removeListener(_onMarks);
    _c?.removeListener(_onBase);
    _c?.dispose();
    _today?.dispose();
    super.dispose();
  }

  void _open(CourseSummary course) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => CourseDetailScreen(courseId: course.id)));
  }

  /// 지도 "내 위치" 버튼: 못 찾으면 까닭을 알림으로
  Future<Position?> _locate() async {
    final p = await _c!.locateMe();
    if (p == null && mounted && _c!.locateNote != null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_c!.locateNote!)));
    }
    return p;
  }

  void _tapPin(CourseSummary course) {
    _c!.pick(course);
    showCourseSheet(context, course, onOpen: () => _open(course));
  }

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(
          children: [
            Icon(Icons.terrain, color: AppColors.primary),
            SizedBox(width: 6),
            Text(Brand.name, style: TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary)),
          ],
        ),
        actions: const [HomeButton(), ProfileButton()], // 오른쪽 위 🏠(첫 화면 새로) · 동그란 프로필(말풍선 메뉴 맨 아래쪽에 다크 모드)
      ),
      body: ListenableBuilder(
        listenable: c,
        builder: (context, _) => RefreshIndicator(
          onRefresh: c.reload,
          child: CenteredBody(
            maxWidth: 760,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
              children: [
                Text(Brand.greeting, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
                // 소개 문장은 넓은 화면에서만: 휴대폰에서는 목록이 너무 아래로 밀려서 (기준 안내 탭에 같은 설명이 있음)
                if (MediaQuery.sizeOf(context).width >= 600) ...[
                  const SizedBox(height: 4),
                  Text('${Brand.tagline} — ${Brand.intro}', style: TextStyle(fontSize: 13, color: AppColors.muted)),
                ],
                const SizedBox(height: 12),
                // 검색칸이 맨 위 (웹은 위쪽 줄에 검색이 있어서 같은 순서로)
                SearchField(names: c.oreumNames, initial: c.q, onSearch: c.search),
                if (c.searches.isNotEmpty) _RecentSearches(c: c),
                if (c.q.isNotEmpty) _SearchBanner(q: c.q, onClear: () => c.search('')),
                // 검색·지도에서 고른 코스를 볼 때는 목록에 집중하게 숨김. 날씨를 못 받으면 아무것도 안 보임
                if (c.q.isEmpty && c.picked == null) TodayCard(c: _today!, awayFrom: c.base.label, onOpen: _open),
                const SizedBox(height: 12),
                _Filters(c: c),
                const SizedBox(height: 12),
                if (c.error != null && c.items.isEmpty)
                  SizedBox(height: 260, child: ErrorView(message: c.error!, onRetry: c.reload))
                else ...[
                  ClipRRect(
                    // 위쪽의 "최근 검색"·"검색 결과" 줄이 생기고 없어져도 지도를 새로 만들지 않도록 이름표(key)를 붙임.
                    // (이름표가 없으면 목록 순서가 밀려 지도가 새로 만들어지고, 지도 그림(타일)이 비어 보였음)
                    key: const ValueKey('course-map'),
                    borderRadius: BorderRadius.circular(AppRadius.card),
                    child: SizedBox(
                      height: 260, // 목록이 첫 화면에 조금이라도 보이게 낮춤
                      // 목록이 처음 올 때 한 번 만들고, 그 뒤로는 번호만 바뀝니다. 조건을 바꾸면 새 번호에 맞춰 다시 잡음.
                      child: c.items.isEmpty && c.loading
                          ? ColoredBox(color: AppColors.primarySoft, child: LoadingView())
                          // 완주 표시가 바뀌면(상세에서 ✓) 번호 위 왕관도 따라 바뀌게 표시를 듣고 다시 그림
                          : ListenableBuilder(
                              listenable: AppScope.of(context).marks,
                              builder: (context, _) => CourseMap(
                                courses: c.items,
                                center: c.base, // 내 위치(못 찾으면 제주시청) — 감귤 점
                                picked: c.picked,
                                fitVersion: c.mapFitVersion,
                                fitToRoutes: c.q.isNotEmpty, // 검색하면 찾은 코스 길이 크게 보이게
                                ranIds: AppScope.of(context).marks.ran, // 완주한 코스는 번호 위에 노란 왕관
                                onTap: _tapPin,
                                onLocate: _locate,
                              ),
                            ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  _ListHeader(c: c),
                  const SizedBox(height: 8),
                  if (c.nearestFar != null && !c.loading) _FarNotice(course: c.nearestFar!),
                  if (c.loading && c.items.isEmpty)
                    const SizedBox(height: 160, child: LoadingView(message: '러닝 코스를 불러오는 중이에요...'))
                  else if (c.items.isEmpty)
                    const SizedBox(height: 200, child: EmptyView(message: '조건에 맞는 코스가 없어요\n거리나 난이도를 바꿔 보세요.'))
                  else
                    for (var i = 0; i < c.items.length; i++) ...[
                      CourseCard(
                        course: c.items[i],
                        index: courseNumber(c.items[i].no, i),
                        highlight: c.picked != null && i == 0,
                        awayFrom: c.base.label,
                        note: c.picked != null && i > 0 && c.items[i].awayM != null
                            ? '고른 코스 출발점에서 ${formatDistance(c.items[i].awayM!)}'
                            : null,
                        onTap: () => _open(c.items[i]),
                      ),
                      const SizedBox(height: 10),
                    ],
                  // "더 보기"에 실패하면 받아 둔 목록은 두고 안내 + 같은 자리부터 다시 시도
                  if (c.moreError != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text('다음 코스를 불러오지 못했어요. ${c.moreError}',
                          textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: AppColors.muted)),
                    ),
                  if (c.canMore)
                    OutlinedButton.icon(
                      onPressed: c.loadingMore ? null : c.more,
                      icon: const Icon(Icons.expand_more),
                      label: Text(
                        c.loadingMore
                            ? '불러오는 중...'
                            : c.moreError != null
                            ? '다시 시도'
                            : '더 보기 (${(c.total - c.items.length).clamp(0, listSize)}개 더)',
                      ),
                    ),
                  const SizedBox(height: 12),
                  Text(
                    '자연휴식년제로 출입 금지인 코스는 뺐어요. 코스는 지도 자료로 자동으로 만들어 대부분 아직 실제로 확인하지 않았으니 현장 안내판을 따라 주세요.',
                    style: TextStyle(fontSize: 11, color: AppColors.muted),
                  ),
                  if (c.source.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(c.source, style: TextStyle(fontSize: 11, color: AppColors.muted)),
                  ],
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// 최근 검색어: 누르면 다시 검색, × 로 하나 지우기, "전체 삭제" 로 모두 지우기
class _RecentSearches extends StatelessWidget {
  const _RecentSearches({required this.c});
  final CoursesController c;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        children: [
          Text('최근 검색', style: TextStyle(fontSize: 12, color: AppColors.muted)),
          const SizedBox(width: 8),
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final q in c.searches) ...[
                    InputChip(
                      label: Text(q, style: const TextStyle(fontSize: 12)),
                      visualDensity: VisualDensity.compact,
                      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      onPressed: () => c.search(q),
                      onDeleted: () => c.removeSearchHistory(q),
                      deleteIcon: const Icon(Icons.close, size: 14),
                      deleteButtonTooltipMessage: '$q 검색 기록 지우기',
                    ),
                    const SizedBox(width: 6),
                  ],
                ],
              ),
            ),
          ),
          TextButton(
            onPressed: c.clearSearchHistory,
            style: TextButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
            child: Text('전체 삭제', style: TextStyle(fontSize: 12, color: AppColors.muted)),
          ),
        ],
      ),
    );
  }
}

class _SearchBanner extends StatelessWidget {
  const _SearchBanner({required this.q, required this.onClear});
  final String q;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        children: [
          Icon(Icons.search, size: 16, color: AppColors.muted),
          const SizedBox(width: 6),
          Expanded(child: Text("'$q' 검색 결과", style: const TextStyle(fontWeight: FontWeight.w700))),
          TextButton.icon(onPressed: onClear, icon: const Icon(Icons.close, size: 14), label: const Text('검색 지우기')),
        ],
      ),
    );
  }
}

/// 거리 칩(한 줄에 다 보이게) · 난이도 칩(다시 누르면 해제) · 정렬
class _Filters extends StatelessWidget {
  const _Filters({required this.c});
  final CoursesController c;

  @override
  Widget build(BuildContext context) {
    final me = AppScope.of(context).profile;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 내 정보를 저장했으면: 내 수준·좋아하는 거리에 맞는 코스만 한 번에
        ListenableBuilder(
          listenable: me,
          builder: (context, _) {
            if (!me.saved) return const SizedBox.shrink();
            final rec = recommendedFilters(me.profile);
            final on = c.band == rec.band && c.difficulty == rec.difficulty;
            final bandLabel = bandChoices.firstWhere((b) => b.$1 == rec.band).$2;
            return Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: FilterChip(
                avatar: Icon(Icons.auto_awesome, size: 16, color: on ? Colors.white : AppColors.accent),
                label: Text('내 맞춤 추천 (${rec.band.isEmpty ? '' : '$bandLabel · '}${rec.difficulty})', style: TextStyle(fontSize: 13, color: on ? Colors.white : AppColors.accent)),
                selected: on,
                showCheckmark: false,
                selectedColor: AppColors.accent,
                side: const BorderSide(color: AppColors.accent),
                onSelected: (_) => on ? c.applyFilters(band: '', difficulty: '') : c.applyFilters(band: rec.band, difficulty: rec.difficulty),
              ),
            );
          },
        ),
        // 거리 칩 5개가 끌지 않아도 한 줄에 다 보이게: 칩을 작게 하고, 그래도 좁은 폰이면 줄 전체를 살짝 줄임(FittedBox)
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: Row(
            children: [
              for (final b in bands) ...[
                ChoiceChip(
                  label: Text(b.label, style: const TextStyle(fontSize: 13)),
                  visualDensity: VisualDensity.compact,
                  materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  labelPadding: const EdgeInsets.symmetric(horizontal: 6),
                  selected: c.band == b.value,
                  onSelected: (_) => c.setBand(b.value),
                ),
                if (b != bands.last) const SizedBox(width: 6),
              ],
            ],
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            for (final d in difficulties) ...[
              ChoiceChip(
                label: Text(d, style: const TextStyle(fontSize: 12)),
                visualDensity: VisualDensity.compact,
                selected: c.difficulty == d,
                onSelected: (_) => c.setDifficulty(d),
              ),
              const SizedBox(width: 6),
            ],
          ],
        ),
        const SizedBox(height: 4),
        Text(c.baseText, style: TextStyle(fontSize: 12, color: AppColors.muted)),
      ],
    );
  }
}

class _ListHeader extends StatelessWidget {
  const _ListHeader({required this.c});
  final CoursesController c;

  @override
  Widget build(BuildContext context) {
    final picked = c.picked;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Text('러닝코스 목록', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                picked != null
                    ? '가까운 코스 ${c.items.length}개'
                    : '${c.total}개${c.total > c.items.length ? ' 중 ${c.items.length}개' : ''}',
                style: TextStyle(fontSize: 13, color: AppColors.muted),
              ),
            ),
            if (picked != null)
              TextButton.icon(onPressed: c.unpick, icon: const Icon(Icons.refresh, size: 16), label: const Text('원래 목록으로'))
            else
              // 정렬은 이 목록의 순서라 목록 제목 줄 오른쪽 끝에 둠 (가까운 순 = 내 위치 기준)
              DropdownButton<String>(
                value: c.sort,
                isDense: true,
                underline: const SizedBox.shrink(),
                borderRadius: BorderRadius.circular(AppRadius.card),
                items: [for (final s in sorts) DropdownMenuItem(value: s.value, child: Text(s.label, style: const TextStyle(fontSize: 13)))],
                onChanged: (v) => v == null ? null : c.setSort(v),
              ),
          ],
        ),
        if (picked != null)
          Text.rich(
            TextSpan(
              style: TextStyle(fontSize: 12, color: AppColors.muted),
              children: [
                const TextSpan(text: '지도에서 고른 '),
                TextSpan(text: picked.name, style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.ink)),
                TextSpan(text: '${eulReul(picked.name)} 포함해 가장 가까운 코스 $listSize개예요. (전체 코스 중)'),
              ],
            ),
          ),
      ],
    );
  }
}

/// 내 위치 근처(5km 안)에 코스가 없을 때: 안내 + 가장 가까운 코스 출발점까지 길 안내(카카오맵, 코스 상세와 같은 기능)
class _FarNotice extends StatelessWidget {
  const _FarNotice({required this.course});
  final CourseSummary course;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.accent.withValues(alpha: 0.1),
        border: Border.all(color: AppColors.accent.withValues(alpha: 0.4)),
        borderRadius: BorderRadius.circular(AppRadius.card),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.location_off_outlined, size: 18, color: AppColors.accent),
              const SizedBox(width: 6),
              Expanded(
                child: Text(MyLocationText.noneNear(nearLimitM ~/ 1000), style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text.rich(
            TextSpan(
              style: TextStyle(fontSize: 13, color: AppColors.muted),
              children: [
                const TextSpan(text: '${MyLocationText.nearest}: '),
                TextSpan(text: course.name, style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.ink)),
                TextSpan(text: ' (${formatDistance(course.awayM!)})'),
              ],
            ),
          ),
          const SizedBox(height: 8),
          FilledButton.icon(
            onPressed: () => launchUrl(Uri.parse(directionsUrl(course.name, course.startLat, course.startLng)), mode: LaunchMode.externalApplication),
            icon: const Icon(Icons.navigation, size: 18),
            label: const Text(MyLocationText.directions),
          ),
        ],
      ),
    );
  }
}
