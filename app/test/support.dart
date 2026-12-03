import 'package:jeju_hanbakwi/api/api_client.dart';
import 'package:jeju_hanbakwi/models/course.dart';

/// 테스트에서 쓰는 코스 JSON (docs/api.md 의 Course 모양). withPath 면 상세(길·높이 포함).
Map<String, dynamic> courseJson({
  int id = 1,
  String name = '새별오름 둘레 코스',
  String kind = 'loop',
  List<String> via = const ['새별오름'],
  int distance = 4820,
  String difficulty = '보통',
  double lat = 33.36,
  double lng = 126.35,
  int? away,
  String? imageUrl,
  String? access, // null 이면 옛 서버처럼 access 칸이 없음
  List<Map<String, String>> accessNotes = const [],
  bool withPath = false,
}) => {
  'id': id,
  'kind': kind,
  'name': name,
  'oreum_id': 10 + id,
  'via': via,
  'distance_m': distance,
  'ascent_m': 96,
  'max_grade': 9.5,
  'difficulty': difficulty,
  'minutes': 36,
  'kcal': 325,
  'start_lat': lat,
  'start_lng': lng,
  'away_m': away,
  'no': id,
  'image_url': imageUrl,
  'image_credit': imageUrl == null ? null : '홍길동 · CC BY-SA 4.0',
  'image_source_url': imageUrl == null ? null : 'https://commons.wikimedia.org/wiki/File:A.jpg',
  if (access != null) ...{'access': access, 'access_notes': accessNotes},
  'via_oreums': [
    for (final v in via) {'name': v, 'lat': lat + 0.004, 'lng': lng + 0.004},
  ],
  'shape': [
    [lng, lat],
    [lng + 0.01, lat],
    [lng + 0.01, lat + 0.01],
    [lng, lat],
  ],
  if (withPath) ...{
    'path': [
      [lng, lat],
      [lng, lat + 0.01], // 북쪽 약 1.1km
      [lng, lat + 0.02],
      [lng, lat],
    ],
    'profile': [
      [0, 100],
      [1000, 110],
      [2000, 150],
      [4400, 100],
    ],
  },
};

CourseSummary course({int id = 1, String name = '새별오름 둘레 코스', double lat = 33.36, double lng = 126.35, int? away}) =>
    CourseSummary.fromJson(courseJson(id: id, name: name, lat: lat, lng: lng, away: away));

/// 서버 없이 화면·컨트롤러를 시험하기 위한 가짜 ApiClient. 어떤 조건으로 불렸는지 기록합니다.
class FakeApi extends ApiClient {
  FakeApi({this.courses = const [], this.total, this.fail = false, this.names = const ['새별오름', '산방산', '다랑쉬오름'], this.detailAccess})
    : super(baseUrl: 'http://fake');

  List<CourseSummary> courses;
  int? total;
  bool fail;
  List<String> names;
  String? detailAccess; // 코스 상세의 출입 상태 (null 이면 칸 없음)
  final List<Map<String, Object?>> calls = [];

  @override
  Future<CourseList> getCourses({
    String band = '',
    String difficulty = '',
    String sort = 'near',
    double? lat,
    double? lng,
    String q = '',
    int? oreumId,
    int size = 10,
    List<int> ids = const [],
  }) async {
    calls.add({'band': band, 'difficulty': difficulty, 'sort': sort, 'lat': lat, 'lng': lng, 'q': q, 'oreumId': oreumId, 'size': size, 'ids': ids});
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    if (ids.isNotEmpty) {
      final found = courses.where((c) => ids.contains(c.id)).toList();
      return CourseList(items: found, total: found.length, source: '길 © OpenStreetMap 기여자 (ODbL)');
    }
    return CourseList(items: courses.take(size).toList(), total: total ?? courses.length, source: '길 © OpenStreetMap 기여자 (ODbL)');
  }

  @override
  Future<Course> getCourse(int id) async {
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    if (id == 404) throw const ApiException('코스를 찾을 수 없습니다.', statusCode: 404);
    final notes = detailAccess == null ? <Map<String, String>>[] : [
      {'text': '문석이오름 — 땅 주인이 출입을 막고 있어요', 'source': 'https://news.example/1', 'checked': '2026-12-03'},
      {'text': "OpenStreetMap 에 '출입 금지·사유'로 표시된 길을 약 160m 지나요", 'source': 'OpenStreetMap', 'checked': '2026-12-03'},
    ];
    return Course.fromJson(courseJson(id: id, withPath: true, access: detailAccess, accessNotes: notes));
  }

  @override
  Future<List<String>> getOreumNames() async => names;
}
