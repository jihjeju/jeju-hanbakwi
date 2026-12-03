// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../format.dart';
import '../theme.dart';

/// 평균 별점 한 줄 "★4.5 (3)". 후기가 없으면 아무것도 그리지 않습니다(코스 카드).
class RatingSummary extends StatelessWidget {
  const RatingSummary({super.key, required this.avg, required this.count, this.size = 13});
  final double? avg;
  final int count;
  final double size;

  @override
  Widget build(BuildContext context) {
    final text = formatRatingSummary(avg, count);
    if (text.isEmpty) return const SizedBox.shrink();
    return Semantics(
      label: '별점 ${formatRatingValue(avg!)}점, 후기 $count개',
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.star_rounded, size: size + 2, color: AppColors.normal),
          const SizedBox(width: 2),
          Text(text.substring(1), style: TextStyle(fontSize: size, fontWeight: FontWeight.w700, color: AppColors.ink)),
        ],
      ),
    );
  }
}

/// 별 다섯 개 그림 (꽉 · 반 · 빈). 값은 0.5 단위로 반올림해서 그립니다.
class StarRow extends StatelessWidget {
  const StarRow({super.key, required this.rating, this.size = 16});
  final double rating;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final f in starFills(rating))
          Icon(
            f >= 1 ? Icons.star_rounded : (f > 0 ? Icons.star_half_rounded : Icons.star_outline_rounded),
            size: size,
            color: f > 0 ? AppColors.normal : AppColors.line,
          ),
      ],
    );
  }
}

/// 별점 고르기: 별의 왼쪽 반을 누르면 반 개, 오른쪽 반이면 한 개. 아래 슬라이더로도 0~5 를 0.5 단위로 고릅니다.
/// (0점은 슬라이더로만 — 별을 하나도 안 누른 상태)
class StarPicker extends StatelessWidget {
  const StarPicker({super.key, required this.value, required this.onChanged});
  final double value;
  final ValueChanged<double> onChanged;

  static const double _star = 40;

  @override
  Widget build(BuildContext context) {
    final fills = starFills(value);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            for (var i = 0; i < 5; i++)
              SizedBox(
                width: _star,
                height: _star,
                child: Stack(
                  children: [
                    Icon(
                      fills[i] >= 1 ? Icons.star_rounded : (fills[i] > 0 ? Icons.star_half_rounded : Icons.star_outline_rounded),
                      size: _star,
                      color: fills[i] > 0 ? AppColors.normal : AppColors.muted,
                    ),
                    // 왼쪽 반 · 오른쪽 반 누르는 자리
                    Row(
                      children: [
                        for (final left in [true, false])
                          Expanded(
                            child: Semantics(
                              button: true,
                              label: '별 ${formatRatingValue(ratingFromTap(i, leftHalf: left))}점',
                              child: GestureDetector(
                                key: ValueKey('star-$i-${left ? 'l' : 'r'}'),
                                behavior: HitTestBehavior.opaque,
                                onTap: () => onChanged(ratingFromTap(i, leftHalf: left)),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            const SizedBox(width: 12),
            Text('${formatRatingValue(value)}점', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          ],
        ),
        Slider(
          value: roundRating(value),
          min: 0,
          max: 5,
          divisions: 10, // 0.5 단위
          label: formatRatingValue(value),
          onChanged: (v) => onChanged(roundRating(v)),
        ),
      ],
    );
  }
}
