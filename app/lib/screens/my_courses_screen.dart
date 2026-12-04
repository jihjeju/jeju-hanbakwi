// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../brand.dart';
import '../controllers/my_courses_controller.dart';
import '../controllers/oreum_stamps_controller.dart';
import '../course_marks.dart' show listPreview, previewList;
import '../format.dart';
import '../models/course.dart';
import '../theme.dart';
import '../widgets/challenges.dart';
import '../widgets/course_card.dart';
import '../widgets/home_button.dart';
import '../widgets/oreum_stamps.dart';
import '../widgets/profile_widgets.dart';
import '../widgets/state_views.dart';
import 'course_detail_screen.dart';

/// 내 코스 탭 (웹 /mine 과 같은 내용): 완주 도전 · 오름 도장 지도 · ♥ 즐겨찾기 · ✓ 완주한 코스. 표시는 이 휴대폰에만 저장됩니다.
class MyCoursesScreen extends StatefulWidget {
  const MyCoursesScreen({super.key});

  @override
  State<MyCoursesScreen> createState() => _MyCoursesScreenState();
}

class _MyCoursesScreenState extends State<MyCoursesScreen> {
  MyCoursesController? _c;
  OreumStampsController? _stamps;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final scope = AppScope.of(context);
    _c ??= MyCoursesController(api: scope.api, marks: scope.marks, offline: scope.offline)..load();
    _stamps ??= OreumStampsController(api: scope.api)..load();
  }

  @override
  void dispose() {
    _c?.dispose();
    _stamps?.dispose();
    super.dispose();
  }

  void _open(CourseSummary course) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => CourseDetailScreen(courseId: course.id)));
  }

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    return Scaffold(
      appBar: AppBar(title: const Text('내 코스'), actions: const [HomeButton(), ProfileButton()]),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: Listenable.merge([c, ?AppScope.of(context).offline]),
          builder: (context, _) {
            final hasOffline = AppScope.of(context).offline != null;
            if (c.error != null && c.favItems.isEmpty && c.ranItems.isEmpty && c.savedItems.isEmpty) {
              return ErrorView(message: c.error!, onRetry: c.load);
            }
            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
              children: [
                Text('즐겨찾기와 완주한 코스는 이 휴대폰에만 저장돼요.', style: TextStyle(fontSize: 13, color: AppColors.muted)),
                // 서버에 못 닿았어도 저장본이 있으면 화면은 그대로 두고 한 줄로 알림
                if (c.error != null) ...[
                  const SizedBox(height: 6),
                  Text('${c.error} 오프라인 저장한 코스는 열 수 있어요.', style: TextStyle(fontSize: 13, color: AppColors.hard)),
                ],
                const SizedBox(height: 16),
                // 내 목록(즐겨찾기·완주·저장)을 먼저: 처음 쓰는 사람에게 0 투성이 배지부터 보이지 않게. 배지·도장은 그 아래
                _Group(
                  icon: Icon(Icons.favorite, color: AppColors.hard, size: 20),
                  title: '즐겨찾기',
                  emptyIcon: Icons.favorite_border,
                  items: c.favItems,
                  loading: c.loading,
                  empty: '코스 상세에서 ♥ 를 누르면 여기에 모여요.',
                  onOpen: _open,
                ),
                const SizedBox(height: 24),
                _Group(
                  icon: Icon(Icons.check, color: AppColors.primary, size: 20),
                  title: '완주한 코스',
                  emptyIcon: Icons.flag_outlined,
                  items: c.ranItems,
                  loading: c.loading,
                  empty: '끝까지 달린 코스는 코스 상세에서 ✓ 를 눌러 보세요.',
                  onOpen: _open,
                ),
                if (hasOffline) ...[
                  const SizedBox(height: 24),
                  _Group(
                    icon: Icon(Icons.download_done, color: AppColors.primary, size: 20),
                    title: OfflineText.group,
                    items: c.savedItems,
                    loading: false,
                    empty: OfflineText.groupEmpty,
                    onOpen: _open,
                  ),
                ],
                const SizedBox(height: 24),
                // 완주한 코스를 아직 받아 오는 중이면 "0개 받음"으로 잘못 보이지 않게 숨김
                if (!c.loading || c.ranItems.length == c.marks.ran.length) ...[
                  Challenges(ran: c.ranItems),
                  const SizedBox(height: 16),
                ],
                OreumStamps(
                  controller: _stamps!,
                  ran: c.ranItems,
                  coursesLoading: c.loading && c.ranItems.length != c.marks.ran.length,
                  onOpen: _open,
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _Group extends StatefulWidget {
  const _Group({required this.icon, required this.title, required this.items, required this.loading, required this.empty, required this.onOpen, this.emptyIcon = Icons.bookmark_border});
  final Widget icon;
  final IconData emptyIcon; // 비었을 때 그림: 묶음마다 그 뜻에 맞게(웹 MyCourses 와 같은 생각)
  final String title;
  final List<CourseSummary> items;
  final bool loading;
  final String empty;
  final void Function(CourseSummary) onOpen;

  @override
  State<_Group> createState() => _GroupState();
}

class _GroupState extends State<_Group> {
  bool _open = false; // "더보기" 펼침

  @override
  Widget build(BuildContext context) {
    final _Group(:icon, :emptyIcon, :title, :items, :loading, :empty, :onOpen) = widget;
    final (:shown, :hidden) = previewList(items, _open);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            icon,
            const SizedBox(width: 6),
            Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            const SizedBox(width: 6),
            Text('${items.length}개', style: TextStyle(fontSize: 13, color: AppColors.muted)),
          ],
        ),
        const SizedBox(height: 8),
        if (items.isEmpty)
          // 높이를 120 으로 못 박으면 두 줄 안내(아이콘 + 글 2줄)가 넘쳐서, 최소 120 에 내용만큼 늘어나게
          ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 120),
            child: loading ? const LoadingView() : EmptyView(message: '아직 $title가 없어요\n$empty', icon: emptyIcon),
          )
        else
          for (final c in shown) ...[
            CourseCard(course: c, index: courseNumber(c.no, 0), onTap: () => onOpen(c)),
            const SizedBox(height: 10),
          ],
        // 5개가 넘으면 나머지는 접어 둠: 목록이 길어도 아래 배지·도장까지 금방 닿게 (웹 MyCourses 와 같음)
        if (items.length > listPreview)
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
              onPressed: () => setState(() => _open = !_open),
              icon: Icon(_open ? Icons.expand_less : Icons.expand_more),
              label: Text(_open ? CourseMarksText.less : CourseMarksText.more(hidden)),
            ),
          ),
      ],
    );
  }
}
