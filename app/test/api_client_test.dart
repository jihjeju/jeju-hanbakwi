import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:jeju_hanbakwi/api/api_client.dart';

import 'support.dart';

/// ApiClient — 주소·쿼리를 docs/api.md 대로 만들고, 오류를 한국어 메시지로 바꾸는지 (가짜 http)
void main() {
  http.Response json(Object body, [int status = 200]) =>
      http.Response.bytes(utf8.encode(jsonEncode(body)), status, headers: {'content-type': 'application/json'});

  test('getCourses: 빈 조건은 보내지 않고, 위치·검색어·개수를 쿼리로', () async {
    late Uri asked;
    final api = ApiClient(
      baseUrl: 'http://api',
      client: MockClient((req) async {
        asked = req.url;
        return json({'items': [courseJson()], 'total': 82, 'source': 'OSM'});
      }),
    );
    final list = await api.getCourses(band: '3-5', lat: 33.4996, lng: 126.5312, q: ' 새별 ', size: 20);
    expect(asked.path, '/courses');
    expect(asked.queryParameters, {
      'band': '3-5', 'sort': 'near', 'lat': '33.4996', 'lng': '126.5312', 'q': '새별', 'size': '20',
      'access': '사유지 주의,일부 통제,확인됨,확인 안 됨', // 출입 금지는 빼고
    });
    await api.getCourses(ids: [3, 1]);
    expect(asked.queryParameters.containsKey('access'), isFalse); // 내 코스는 표시한 코스 그대로
    expect(list.total, 82);
    expect(list.items.single.name, '새별오름 둘레 코스');
  });

  test('getCourse · getOreumNames(코스가 지나는 오름만)', () async {
    final asked = <Uri>[];
    final api = ApiClient(
      baseUrl: 'http://api',
      client: MockClient((req) async {
        asked.add(req.url);
        if (req.url.path == '/oreums') {
          return json({'items': [{'name': '새별오름'}, {'name': '산방산'}], 'total': 2, 'source': ''});
        }
        return json(courseJson(id: 7, withPath: true));
      }),
    );
    expect((await api.getCourse(7)).path.length, 4);
    expect(await api.getOreumNames(), ['새별오름', '산방산']);
    expect(asked.last.queryParameters, {'has_course': 'true'});
  });

  test('404 는 서버의 detail 글, 서버가 꺼져 있으면 연결 안내', () async {
    final notFound = ApiClient(baseUrl: 'http://api', client: MockClient((_) async => json({'detail': '코스를 찾을 수 없습니다.'}, 404)));
    await expectLater(
      notFound.getCourse(9999),
      throwsA(isA<ApiException>().having((e) => e.message, 'message', '코스를 찾을 수 없습니다.').having((e) => e.isNotFound, '404', true)),
    );
    final down = ApiClient(baseUrl: 'http://api', client: MockClient((_) async => throw Exception('connection refused')));
    await expectLater(down.getCourses(), throwsA(isA<ApiException>().having((e) => e.statusCode, 'status', isNull)));
  });
}
