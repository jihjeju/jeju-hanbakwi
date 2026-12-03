import 'dart:math' as math;

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../format.dart';
import '../profile.dart';
import '../theme.dart';
import 'jeju_avatar.dart';

/// 내 정보 입력 (웹 ProfileForm 과 같음): 몸무게·평소 페이스(예상 시간·칼로리 계산), 러닝 수준·좋아하는 거리(맞춤 추천),
/// 성별·나이(선택). 처음 인사 화면과 프로필 화면에서 같이 씁니다. 계산은 profile.dart.
class ProfileForm extends StatefulWidget {
  const ProfileForm({super.key, required this.initial, required this.onSave, this.onSkip, this.saveLabel = '저장'});

  final Profile initial;
  final ValueChanged<Profile> onSave;
  final VoidCallback? onSkip;
  final String saveLabel;

  @override
  State<ProfileForm> createState() => _ProfileFormState();
}

class _ProfileFormState extends State<ProfileForm> {
  late final _weight = TextEditingController(text: _num(widget.initial.weightKg));
  late final _pace = TextEditingController(text: formatPace(widget.initial.paceSec).replaceAll("'", ':').replaceAll('"', ''));
  late final _age = TextEditingController(text: widget.initial.age?.toString() ?? '');
  late Gender _gender = widget.initial.gender;
  late Level _level = widget.initial.level;
  late String _band = widget.initial.band;
  late String? _avatar = widget.initial.avatar;

  static String _num(double v) => v == v.roundToDouble() ? v.round().toString() : v.toString();

  @override
  void dispose() {
    _weight.dispose();
    _pace.dispose();
    _age.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final weight = double.tryParse(_weight.text.trim());
    final pace = parsePace(_pace.text);
    final ageText = _age.text.trim();
    final age = ageText.isEmpty ? null : int.tryParse(ageText);
    final weightOk = weight != null && weight >= 30 && weight <= 150;
    final ageOk = ageText.isEmpty || (age != null && age >= 10 && age <= 90);
    final ok = weightOk && pace != null && ageOk;
    final draft = Profile(
      gender: _gender,
      age: ageOk ? age : null,
      weightKg: weightOk ? weight : widget.initial.weightKg,
      paceSec: pace ?? widget.initial.paceSec,
      level: _level,
      band: _band,
      avatar: _avatar,
    );

    Widget chips<T>(List<(T, String)> items, T selected, ValueChanged<T> onPick) => Wrap(
      spacing: 6,
      runSpacing: 6,
      children: [
        for (final (v, label) in items)
          ChoiceChip(
            label: Text(label, style: const TextStyle(fontSize: 12)),
            visualDensity: VisualDensity.compact,
            selected: selected == v,
            onSelected: (_) => setState(() => onPick(v)),
          ),
      ],
    );
    // 한 줄에 칸을 똑같이 나눠 담는 고르기 (러닝 수준 3개 · 좋아하는 거리 5개가 줄이 바뀌지 않게).
    // 글이 길면 칸 안에서 작아짐(FittedBox), [sub] 는 아래 작은 줄(예: 쉬움 코스 추천)
    Widget oneRow<T>(List<(T, String, String?)> items, T selected, ValueChanged<T> onPick) => Row(
      children: [
        for (final (i, (v, text, sub)) in items.indexed) ...[
          if (i > 0) const SizedBox(width: 6),
          Expanded(
            child: Semantics(
              button: true,
              selected: selected == v,
              label: sub == null ? text : '$text $sub',
              excludeSemantics: true,
              child: InkWell(
                borderRadius: BorderRadius.circular(AppRadius.pill),
                onTap: () => setState(() => onPick(v)),
                child: Container(
                  height: sub == null ? 38 : 48,
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: selected == v ? AppColors.primary : AppColors.surface,
                    borderRadius: BorderRadius.circular(AppRadius.pill),
                    border: Border.all(color: selected == v ? AppColors.primary : AppColors.line),
                  ),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(text, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: selected == v ? Colors.white : AppColors.ink)),
                        if (sub != null) Text(sub, style: TextStyle(fontSize: 10.5, color: selected == v ? Colors.white : AppColors.muted)),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ],
    );
    const label = TextStyle(fontSize: 14, fontWeight: FontWeight.w700);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 프로필 그림 12칸 = 6개씩 2줄: 맨 앞 "기본"(사람 모양, null) + 직접 그린 제주 그림 11개 (웹 ProfileForm 과 같음)
        Text.rich(TextSpan(text: '프로필 그림 ', style: label, children: [
          TextSpan(text: '· ${avatarLabel(_avatar) ?? '기본'}', style: TextStyle(fontWeight: FontWeight.w400, color: AppColors.muted)),
        ])),
        const SizedBox(height: 8),
        LayoutBuilder(builder: (context, box) {
          // 폭을 6칸으로 나눔 (넓은 화면에서도 한 줄 6개 그대로, 칸은 58 까지만 커짐)
          const gap = 8.0;
          final cell = math.min(58.0, (box.maxWidth - gap * 5) / 6);
          return SizedBox(
            width: cell * 6 + gap * 5,
            child: Wrap(
              spacing: gap,
              runSpacing: gap,
              children: [
                for (final (id, name) in <(String?, String)>[(null, '기본'), ...avatarChoices])
                  Semantics(
                    button: true,
                    selected: _avatar == id,
                    label: name,
                    excludeSemantics: true,
                    child: Tooltip(
                      message: name,
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: () => setState(() => _avatar = id),
                        child: Container(
                          // 고른 칸은 테두리가 두꺼워져도 칸 크기가 같게 안쪽 여백을 줄임
                          padding: EdgeInsets.all(_avatar == id ? 2 : 4),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: _avatar == id ? AppColors.primary : AppColors.line, width: _avatar == id ? 3 : 1),
                          ),
                          child: JejuAvatar(avatar: id, size: cell - 10),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          );
        }),
        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _weight,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(labelText: '몸무게', suffixText: 'kg', errorText: weightOk ? null : '30~150'),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: TextField(
                controller: _pace,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(labelText: '평소 페이스', hintText: '6:30', suffixText: '/km', errorText: pace != null ? null : '3:00~12:00'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        const Text('러닝 수준', style: label),
        const SizedBox(height: 6),
        oneRow([for (final l in Level.values) (l, levelLabels[l]!.$1, levelLabels[l]!.$2)], _level, (v) => _level = v),
        const SizedBox(height: 14),
        const Text('좋아하는 거리', style: label),
        const SizedBox(height: 6),
        oneRow([for (final (v, t) in bandChoices) (v, t, null)], _band, (v) => _band = v),
        const SizedBox(height: 14),
        Text.rich(TextSpan(text: '성별 ', style: label, children: [TextSpan(text: '(선택)', style: TextStyle(fontWeight: FontWeight.w400, color: AppColors.muted))])),
        const SizedBox(height: 6),
        chips([for (final g in Gender.values) (g, genderLabels[g]!)], _gender, (v) => _gender = v),
        const SizedBox(height: 10),
        SizedBox(
          width: 160,
          child: TextField(
            controller: _age,
            keyboardType: TextInputType.number,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(labelText: '나이 (선택)', errorText: ageOk ? null : '10~90'),
          ),
        ),
        const SizedBox(height: 14),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: AppColors.primarySoft, borderRadius: BorderRadius.circular(AppRadius.card)),
          child: Text(
            '예) 5km · 오르막 100m 코스 → ${formatMinutes(personalMinutes(5000, 100, draft))} · ${personalKcal(5000, draft)}kcal\n'
            '계산에는 몸무게·페이스만 써요. 내 정보는 이 휴대폰에만 저장돼요.',
            style: TextStyle(fontSize: 12, color: AppColors.ink),
          ),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            FilledButton(onPressed: ok ? () => widget.onSave(draft) : null, child: Text(widget.saveLabel)),
            if (widget.onSkip != null) ...[
              const SizedBox(width: 8),
              OutlinedButton(onPressed: widget.onSkip, child: const Text('건너뛰기')),
            ],
          ],
        ),
      ],
    );
  }
}
