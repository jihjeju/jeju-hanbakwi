import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../models/topic.dart';
import '../../theme.dart';

/// 세 주제 화면의 맨 위에 함께 쓰는 부품.
/// 학습용 표시(notice)는 늘 보이고, 기업이 낸 조건은 접어 둡니다(펼치면 범위 · 대상 · 형식 · 이야기 · 지킬 것 · 발표).
/// [topic] 이 null(목록을 거치지 않고 열었거나 못 불러옴)이면 아무것도 그리지 않아, 본문은 그대로 보입니다.
class TopicBriefSection extends StatelessWidget {
  const TopicBriefSection({super.key, required this.topic});
  final Topic? topic;

  @override
  Widget build(BuildContext context) {
    final t = topic;
    if (t == null) return const SizedBox.shrink();
    final b = t.brief;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(t.company, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.primary)),
          const SizedBox(height: 2),
          Text(t.question, style: const TextStyle(color: AppColors.muted)),
          const SizedBox(height: 8),
          // 학습용 표시: 작게, 하지만 숨기지 않습니다.
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: AppColors.primary.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(AppRadius.pill),
            ),
            child: Text(b.notice, style: const TextStyle(fontSize: 12, color: AppColors.primaryDark)),
          ),
          Card(
            margin: const EdgeInsets.only(top: 8),
            child: ExpansionTile(
              // 기본은 접힘. 펼친 안쪽의 위 · 아래 줄(테두리)은 카드와 겹쳐 보이므로 끕니다.
              shape: const Border(),
              collapsedShape: const Border(),
              title: const Text('기업이 낸 조건', style: TextStyle(fontWeight: FontWeight.w700)),
              childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              expandedCrossAxisAlignment: CrossAxisAlignment.start,
              expandedAlignment: Alignment.centerLeft,
              children: [
                _line('범위', b.scope),
                _line('대상', b.target),
                _line('형식', b.format),
                _line('이 샘플이 담은 제주 이야기', b.story),
                _list('만들 때 지킬 것', b.rules),
                _list('발표에서 보여 줄 것', b.present),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _line(String label, String value) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
            Text(value),
          ],
        ),
      );

  Widget _list(String label, List<String> items) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
            for (final i in items) Text('• $i'),
          ],
        ),
      );
}

/// 바깥 주소 한 줄. 앱에 url_launcher 가 없고 새 패키지를 더하지 않기로 했으므로,
/// 누르는 링크 대신 길게 눌러 고를 수 있는 글(SelectableText)로 보여 줍니다(복사해서 브라우저에 붙여 넣기).
class UrlText extends StatelessWidget {
  const UrlText({super.key, required this.label, required this.url, this.what});
  final String label;
  final String url;
  final String? what;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
          if (what != null) Text(what!, style: const TextStyle(color: AppColors.muted)),
          // 누르면 바깥 브라우저(지도 앱)로 엽니다. 열지 못하는 기기에서도 주소는 보이게 글자로 둡니다.
          InkWell(
            onTap: () => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication),
            child: Text(url, style: const TextStyle(color: AppColors.secondary, decoration: TextDecoration.underline)),
          ),
        ],
      ),
    );
  }
}
