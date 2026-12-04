// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../controllers/reviews_controller.dart';
import '../format.dart';
import '../models/review.dart';
import '../theme.dart';
import 'login_panel.dart';
import 'rating_stars.dart';
import 'state_views.dart';

/// 코스 상세의 "별점 후기" 칸: 평균 · 내 후기(쓰기/고치기/지우기) · 후기 목록(최근 순).
/// 로그인 안 했으면 로그인 칸([LoginPanel])을 보여 줍니다.
class ReviewsSection extends StatefulWidget {
  const ReviewsSection({super.key, required this.courseId});
  final int courseId;

  @override
  State<ReviewsSection> createState() => _ReviewsSectionState();
}

class _ReviewsSectionState extends State<ReviewsSection> {
  ReviewsController? _c;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final scope = AppScope.of(context);
    _c ??= ReviewsController(api: scope.api, auth: scope.auth, courseId: widget.courseId)..load();
  }

  @override
  void dispose() {
    _c?.dispose();
    super.dispose();
  }

  Future<void> _write() async {
    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true, // 글자판이 올라와도 칸이 가려지지 않게
      showDragHandle: true,
      builder: (_) => _ReviewForm(c: _c!),
    );
    if (saved == true && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('후기를 남겼어요.')));
    }
  }

  Future<void> _remove() async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('내 후기를 지울까요?'),
        content: const Text('지운 후기는 되돌릴 수 없어요.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('그대로 두기')),
          TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('지우기')),
        ],
      ),
    );
    if (yes != true || !mounted) return;
    final messenger = ScaffoldMessenger.of(context);
    final ok = await _c!.remove();
    messenger.showSnackBar(SnackBar(content: Text(ok ? '후기를 지웠어요.' : (_c?.saveError ?? '지우지 못했어요.'))));
  }

  @override
  Widget build(BuildContext context) {
    final c = _c!;
    final auth = AppScope.of(context).auth;
    return ListenableBuilder(
      listenable: Listenable.merge([c, auth]),
      builder: (context, _) {
        final mine = c.mine;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Text('별점 후기', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                const SizedBox(width: 10),
                if (c.reviewCount > 0)
                  RatingSummary(avg: c.ratingAvg, count: c.reviewCount, size: 15)
                else if (!c.loading && c.error == null)
                  Text('아직 후기가 없어요', style: TextStyle(fontSize: 13, color: AppColors.muted)),
              ],
            ),
            const SizedBox(height: 10),
            if (!auth.loggedIn)
              const LoginPanel()
            else ...[
              if (mine != null)
                _ReviewTile(review: mine, onEdit: c.saving ? null : _write, onDelete: c.saving ? null : _remove)
              else
                FilledButton.icon(onPressed: _write, icon: const Icon(Icons.rate_review_outlined, size: 18), label: const Text('후기 쓰기')),
              Row(
                children: [
                  Flexible(
                    child: Text('${auth.label}(으)로 로그인했어요', style: TextStyle(fontSize: 12, color: AppColors.muted), overflow: TextOverflow.ellipsis),
                  ),
                  TextButton(onPressed: auth.signOut, child: const Text('로그아웃', style: TextStyle(fontSize: 12))),
                ],
              ),
            ],
            const SizedBox(height: 6),
            if (c.loading && c.items.isEmpty)
              const SizedBox(height: 80, child: LoadingView())
            else if (c.error != null)
              // 높이를 못 박으면 안내가 두 줄일 때 넘쳐서(인터넷 없이 저장본을 열 때 자주 보임) 최소 높이만
              ConstrainedBox(constraints: const BoxConstraints(minHeight: 180), child: ErrorView(message: c.error!, onRetry: c.load))
            else if (c.items.where((r) => !r.mine).isEmpty)
              Text(mine == null ? '첫 후기를 남겨 주세요.' : '다른 사람의 후기는 아직 없어요.', style: TextStyle(fontSize: 13, color: AppColors.muted))
            else
              // 내 후기는 위에 따로 보여 주므로 목록에서는 뺌
              for (final r in c.items.where((r) => !r.mine)) ...[
                _ReviewTile(review: r),
                const SizedBox(height: 8),
              ],
          ],
        );
      },
    );
  }
}

/// 후기 한 장: 별 · 점수 · 닉네임 · 날짜 · 글. 내 후기면 고치기·지우기 버튼
class _ReviewTile extends StatelessWidget {
  const _ReviewTile({required this.review, this.onEdit, this.onDelete});
  final Review review;
  final VoidCallback? onEdit;
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: review.mine ? AppColors.primarySoft : AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadius.card),
        border: Border.all(color: review.mine ? AppColors.primary : AppColors.line),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 4,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StarRow(rating: review.rating),
              Text(formatRatingValue(review.rating), style: const TextStyle(fontWeight: FontWeight.w700)),
              Text(review.mine ? '내 후기 · ${review.nickname}' : review.nickname, style: const TextStyle(fontSize: 13)),
              Text(review.dateLabel, style: TextStyle(fontSize: 12, color: AppColors.muted)),
            ],
          ),
          if (review.body.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(review.body, style: const TextStyle(fontSize: 14, height: 1.4)),
          ],
          if (review.mine)
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton.icon(onPressed: onEdit, icon: const Icon(Icons.edit_outlined, size: 16), label: const Text('고치기')),
                TextButton.icon(onPressed: onDelete, icon: const Icon(Icons.delete_outline, size: 16), label: const Text('지우기')),
              ],
            ),
        ],
      ),
    );
  }
}

/// 후기 쓰기·고치기 칸 (아래에서 올라오는 시트). 내 후기가 있으면 그 값으로 채워 둠
class _ReviewForm extends StatefulWidget {
  const _ReviewForm({required this.c});
  final ReviewsController c;

  @override
  State<_ReviewForm> createState() => _ReviewFormState();
}

class _ReviewFormState extends State<_ReviewForm> {
  late double _rating = widget.c.mine?.rating ?? 5;
  late final _nickname = TextEditingController(text: widget.c.mine?.nickname ?? '');
  late final _body = TextEditingController(text: widget.c.mine?.body ?? '');

  @override
  void dispose() {
    _nickname.dispose();
    _body.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final navigator = Navigator.of(context);
    final ok = await widget.c.save(rating: _rating, nickname: _nickname.text, body: _body.text);
    if (ok) navigator.pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.c;
    return Padding(
      // 글자판 높이만큼 위로 올림
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        child: ListenableBuilder(
          listenable: c,
          builder: (context, _) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(c.mine == null ? '후기 쓰기' : '내 후기 고치기', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              StarPicker(value: _rating, onChanged: (v) => setState(() => _rating = v)),
              TextField(
                key: const ValueKey('review-nickname'),
                controller: _nickname,
                maxLength: nicknameMax,
                decoration: const InputDecoration(labelText: '닉네임', hintText: '비우면 "러너"'),
              ),
              TextField(
                key: const ValueKey('review-body'),
                controller: _body,
                maxLength: reviewBodyMax,
                minLines: 2,
                maxLines: 5,
                decoration: const InputDecoration(labelText: '짧은 글 (선택)', hintText: '길 상태, 경치, 달리기 팁 등'),
              ),
              if (c.saveError != null) ...[
                const SizedBox(height: 4),
                Text(c.saveError!, style: TextStyle(color: AppColors.hard, fontSize: 13)),
              ],
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton(onPressed: c.saving ? null : _save, child: Text(c.saving ? '저장하는 중...' : '저장')),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
