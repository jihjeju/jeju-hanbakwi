// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../controllers/nearby_controller.dart';
import '../nearby.dart';
import '../theme.dart';

/// 종류마다 아이콘·색 (웹 lib/nearby.ts 와 같은 색: 주차장 바다 · 화장실 현무암 · 정류장 동백)
const nearbyIcons = {'parking': Icons.local_parking, 'toilet': Icons.wc, 'bus_stop': Icons.directions_bus};
Color nearbyColor(String kind) => switch (kind) {
  'parking' => AppColors.sea,
  'toilet' => AppColors.isDark ? AppColors.stone : AppColors.stoneDark, // 어두운 바탕에서도 보이게
  _ => AppColors.camellia,
};

/// 코스 상세의 "출발점 근처" (웹 components/CourseNearby.tsx 와 같은 내용):
/// 1km 안 주차장 · 화장실 · 버스 정류장의 아이콘 · 이름 · 거리. 늦어도 코스 화면은 먼저 보입니다.
class NearbyCard extends StatelessWidget {
  const NearbyCard({super.key, required this.controller});
  final NearbyController controller;

  @override
  Widget build(BuildContext context) {
    final c = controller;
    final muted = TextStyle(fontSize: 13, color: AppColors.muted);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppRadius.card),
        border: Border.all(color: AppColors.line),
      ),
      child: ListenableBuilder(
        listenable: c,
        builder: (context, _) {
          final n = c.nearby;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('출발점 근처', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              if (c.loading)
                Text('주차장·화장실·버스 정류장을 찾는 중이에요...', style: muted)
              else if (n == null)
                Row(
                  children: [
                    Expanded(child: Text('지금은 근처 시설을 불러오지 못했어요.', style: muted)),
                    TextButton(onPressed: c.load, child: const Text('다시 시도')),
                  ],
                )
              else if (n.items.isEmpty)
                Text('출발점 ${n.radiusM ~/ 1000}km 안에 알려진 주차장·화장실·버스 정류장이 없어요. 물과 교통편을 미리 챙기세요.', style: muted)
              else ...[
                for (final p in n.items)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 5),
                    child: Row(
                      children: [
                        Icon(nearbyIcons[p.kind], size: 18, color: nearbyColor(p.kind), semanticLabel: nearbyKindLabel(p.kind)),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text.rich(
                            TextSpan(text: p.name, children: [
                              // 이름만으로 무엇인지 모를 때 종류 글 (예: "제6부두 · 버스 정류장")
                              if (nearbyKindHint(p.kind, p.name) case final hint?) TextSpan(text: ' · $hint', style: TextStyle(fontSize: 12, color: AppColors.muted)),
                            ]),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 14),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(formatNearbyDistance(p.distanceM), style: TextStyle(fontSize: 12, color: AppColors.muted)),
                      ],
                    ),
                  ),
                const SizedBox(height: 4),
                Text('곧은 거리예요. 지도의 작은 표지로 자리를 볼 수 있어요.', style: TextStyle(fontSize: 11, color: AppColors.muted)),
              ],
              if (n != null) Align(alignment: Alignment.centerRight, child: Text(n.source, style: TextStyle(fontSize: 11, color: AppColors.muted))),
            ],
          );
        },
      ),
    );
  }
}

/// 지도의 작은 표지: 흰 테두리 동그라미 + 종류 아이콘 (웹 지도의 P·WC·버스 표지와 같은 색)
class NearbyPin extends StatelessWidget {
  const NearbyPin({super.key, required this.kind});
  final String kind;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(color: nearbyColor(kind), shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 1.8)),
      child: Icon(nearbyIcons[kind], size: 13, color: Colors.white),
    );
  }
}
