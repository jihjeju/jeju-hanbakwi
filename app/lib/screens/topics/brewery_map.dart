import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../../models/topic.dart';
import '../../theme.dart';
import '../../widgets/login_prompt.dart' show showSnack;

/// 양조장 지도. 양조장은 상세 화면이 없으므로 핀을 누르면 이름만 잠깐 알려 줍니다.
/// (위치는 마을 수준의 대략 값이라 [SpotMap] 의 "자세히" 시트를 쓰지 않습니다.)
class BreweryMap extends StatelessWidget {
  const BreweryMap({super.key, required this.breweries});
  final List<Brewery> breweries;

  static const _jejuCenter = LatLng(33.38, 126.55);

  @override
  Widget build(BuildContext context) {
    return FlutterMap(
      options: const MapOptions(
        initialCenter: _jejuCenter,
        initialZoom: 9.5,
        interactionOptions: InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
      ),
      children: [
        TileLayer(
          urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          userAgentPackageName: 'com.goldmagnet.jejuhanbakwi',
        ),
        MarkerLayer(
          markers: [
            for (final b in breweries)
              Marker(
                point: LatLng(b.lat, b.lng),
                width: 44,
                height: 44,
                alignment: Alignment.topCenter,
                child: GestureDetector(
                  onTap: () => showSnack(context, b.name),
                  child: const Icon(Icons.location_on, color: AppColors.secondary, size: 40),
                ),
              ),
          ],
        ),
        const SimpleAttributionWidget(source: Text('OpenStreetMap contributors')),
      ],
    );
  }
}
