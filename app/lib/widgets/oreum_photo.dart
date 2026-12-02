// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/course.dart';
import '../theme.dart';
import 'course_shape.dart';

/// 오름 사진. 사진이 없거나 불러오지 못하면 그 코스의 실제 길 모양 그림을 보여 줍니다.
class OreumPhoto extends StatelessWidget {
  const OreumPhoto({super.key, required this.course, this.showNames = false, this.fit = BoxFit.cover});

  final CourseSummary course;
  final bool showNames;
  final BoxFit fit;

  @override
  Widget build(BuildContext context) {
    final shape = CourseShapeView(shape: course.shape, oreums: course.viaOreums, showNames: showNames, label: course.name);
    final url = course.imageUrl;
    if (url == null || !url.startsWith('https://')) return shape;
    return Semantics(
      label: '${course.oreumName} 사진',
      image: true,
      child: Image.network(
        url,
        fit: fit,
        // 사진을 불러오지 못하면(주소가 바뀌었거나 인터넷이 없을 때) 코스 모양 그림으로
        errorBuilder: (_, _, _) => shape,
        loadingBuilder: (_, child, progress) => progress == null ? child : Container(color: AppColors.primarySoft),
      ),
    );
  }
}

/// 사진 출처 한 줄: "사진: 저작자 · 라이선스" (누르면 원본). 사진이 없으면 아무것도 안 그림.
class PhotoCredit extends StatelessWidget {
  const PhotoCredit({super.key, required this.course});
  final CourseSummary course;

  @override
  Widget build(BuildContext context) {
    final credit = course.imageCredit;
    if (credit == null || course.imageUrl == null) return const SizedBox.shrink();
    final source = course.imageSourceUrl;
    final wiki = source?.contains('wikimedia.org') ?? false;
    final text = Text(
      '사진: $credit${wiki ? ' (위키미디어 공용)' : ''}',
      style: TextStyle(
        fontSize: 12,
        color: AppColors.muted,
        decoration: source == null ? null : TextDecoration.underline,
      ),
    );
    if (source == null) return text;
    return InkWell(onTap: () => launchUrl(Uri.parse(source), mode: LaunchMode.externalApplication), child: text);
  }
}
