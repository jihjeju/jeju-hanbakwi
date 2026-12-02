// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../brand.dart';
import '../hangul.dart';
import '../theme.dart';

/// 검색 칸: 흐린 "검색하기" + 오른쪽 돋보기. 글자를 쓰면(초성만 맞아도) 코스가 지나는 오름을 5개까지 추천하고
/// 맞은 글자는 주황색 글씨. 추천을 누르거나 키보드의 검색(확인)을 누르면 [onSearch].
class SearchField extends StatefulWidget {
  const SearchField({super.key, required this.names, required this.initial, required this.onSearch});

  final List<String> names; // 추천할 오름 이름들
  final String initial;
  final ValueChanged<String> onSearch;

  @override
  State<SearchField> createState() => _SearchFieldState();
}

class _SearchFieldState extends State<SearchField> {
  late final TextEditingController _text = TextEditingController(text: widget.initial);
  final FocusNode _focus = FocusNode();

  @override
  void didUpdateWidget(SearchField old) {
    super.didUpdateWidget(old);
    // "검색 지우기" 등으로 바깥 검색어가 바뀌면 칸도 같은 글자로
    if (old.initial != widget.initial && _text.text != widget.initial) _text.text = widget.initial;
  }

  @override
  void dispose() {
    _text.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _go(String value) {
    _focus.unfocus();
    widget.onSearch(value);
  }

  @override
  Widget build(BuildContext context) {
    return RawAutocomplete<Suggestion>(
      textEditingController: _text,
      focusNode: _focus,
      optionsBuilder: (value) => suggest(widget.names, value.text),
      displayStringForOption: (s) => s.name,
      onSelected: (s) => _go(s.name),
      fieldViewBuilder: (context, controller, focus, _) => TextField(
        controller: controller,
        focusNode: focus,
        maxLength: 30,
        textInputAction: TextInputAction.search,
        onSubmitted: _go,
        decoration: InputDecoration(
          hintText: Brand.searchHint,
          counterText: '',
          suffixIcon: IconButton(
            tooltip: '검색',
            icon: Icon(Icons.search, color: AppColors.muted.withValues(alpha: 0.6)),
            onPressed: () => _go(controller.text),
          ),
        ),
      ),
      optionsViewBuilder: (context, onSelected, options) => Align(
        alignment: Alignment.topLeft,
        child: Material(
          elevation: 6,
          borderRadius: BorderRadius.circular(AppRadius.card),
          color: AppColors.surface,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 320, maxHeight: 260),
            child: ListView(
              padding: const EdgeInsets.symmetric(vertical: 4),
              shrinkWrap: true,
              children: [
                for (final s in options)
                  ListTile(
                    dense: true,
                    leading: const Icon(Icons.landscape, size: 18, color: AppColors.oreum),
                    title: _Highlighted(suggestion: s),
                    onTap: () => onSelected(s),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// 오름 이름에서 맞은 글자만 주황색 글씨로
class _Highlighted extends StatelessWidget {
  const _Highlighted({required this.suggestion});
  final Suggestion suggestion;

  @override
  Widget build(BuildContext context) {
    final (before, hit, after) = splitByMatch(suggestion.name, suggestion.match);
    return Text.rich(
      TextSpan(
        style: const TextStyle(fontSize: 14, color: AppColors.ink),
        children: [
          TextSpan(text: before),
          TextSpan(text: hit, style: const TextStyle(color: AppColors.accent)),
          TextSpan(text: after),
        ],
      ),
    );
  }
}
