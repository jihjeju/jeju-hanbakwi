// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../theme.dart';
import '../widgets/game_banner.dart';
import '../widgets/home_button.dart';
import '../widgets/state_views.dart';

/// 기준 안내 (웹 /about 과 같은 내용): 코스 만드는 방법 · 숫자 계산 기준 · 달리기 전 주의 · 자료 출처 · 게임 배너
class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  static const _sections = [
    (
      title: '코스는 이렇게 만들었어요',
      items: [
        '오름 둘레: 오름 꼭대기에서 600m 떨어진 네 점(북·동·남·서)을 실제 걷는 길로 이어 출발점으로 돌아오는 한 바퀴예요.',
        '오름 잇기: 서로 2.5km 안에 있는 오름 세 곳을 이어 한 바퀴 도는 긴 코스예요.',
        '길이 너무 멀리 돌아가거나, 근처에 걷는 길이 없는 오름(한라산 안쪽 봉우리 등)은 코스를 만들지 않았어요.',
      ],
    ),
    (
      title: '숫자는 이렇게 계산해요',
      items: [
        '예상 시간: 1km 에 6분 30초 + 오르막 20m 마다 1분.',
        '칼로리: 몸무게 × 거리(km) × 1.036 (달리기 어림식). 오른쪽 위 프로필에 몸무게·평소 페이스를 넣으면 내 기준으로 계산하고, 넣지 않으면 65kg · 6분 30초로 계산해요.',
        '오르막·경사: 길 위 100m 마다 높이를 재서 오른 높이를 더하고, 가장 가파른 곳의 기울기(%)를 구해요.',
        '난이도: 1km 마다 22m 이상 오르면 보통, 35m 이상이면 어려움. 40% 넘는 아주 가파른 곳이 있으면 적어도 보통이에요.',
      ],
    ),
    (
      title: '달리기 전에 꼭 확인하세요',
      items: [
        "오름은 보호를 위해 '자연휴식년제'로 출입을 막는 곳이 있어요. 현장 안내판을 꼭 따라 주세요.",
        "출입 안내: 근거가 있을 때만 출입 금지 · 사유지 주의 · 일부 통제 · 확인됨으로 표시하고, 근거(출처 · 확인한 날)를 코스 상세에 적어요. 근거가 없으면 '확인 안 됨'이에요. 출입 금지 코스는 목록과 추천에서 빼요.",
        '코스에는 차가 다니는 길이 섞여 있을 수 있어요. 갓길·인도가 없는 곳은 걸어서 지나가세요.',
        '목장·사유지 길은 출입이 안 될 수 있어요. 해가 진 뒤에는 불빛이 없는 길이 많아요.',
        '높이 자료는 약 16m 칸의 지형 자료라 실제와 조금 다를 수 있어요.',
      ],
    ),
    (
      title: '자료 출처',
      items: [
        '오름 위치·이름과 길: © OpenStreetMap 기여자 (ODbL 1.0)',
        '길 잇기: FOSSGIS 길찾기 서버(OSRM, 걷는 길)',
        '높이: AWS Terrain Tiles (Mapzen Terrarium)',
        '지도 그림: © OpenStreetMap 기여자',
        '코스 그림: 사진 대신 모든 코스를 그 코스의 실제 길(OpenStreetMap)을 줄여 그린 그림과 지나는 오름 ▲ 으로 보여 줘요.',
      ],
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('기준 안내', style: TextStyle(fontWeight: FontWeight.w800)),
        actions: const [HomeButton(), SizedBox(width: 4)],
      ),
      body: CenteredBody(
        maxWidth: 760,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
          children: [
            for (final s in _sections) ...[
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(s.title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                      const SizedBox(height: 8),
                      for (final item in s.items)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('•  ', style: TextStyle(color: AppColors.muted)),
                              Expanded(child: Text(item, style: TextStyle(fontSize: 14, height: 1.5, color: AppColors.muted))),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
            ],
            // 자료 출처(마지막 칸) 바로 밑
            const GameBanner(),
          ],
        ),
      ),
    );
  }
}
