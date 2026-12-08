import 'package:jeju_hanbakwi/api/api_client.dart';
import 'package:jeju_hanbakwi/models/artrun.dart';
import 'package:jeju_hanbakwi/models/chat.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/models/nearby.dart';
import 'package:jeju_hanbakwi/models/oreum_point.dart';
import 'package:jeju_hanbakwi/models/weather.dart';
import 'package:jeju_hanbakwi/models/review.dart';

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
    List<int> fav = const [],
    String? cursor,
  }) async {
    calls.add({'band': band, 'difficulty': difficulty, 'sort': sort, 'lat': lat, 'lng': lng, 'q': q, 'oreumId': oreumId, 'size': size, 'ids': ids, 'fav': fav, 'cursor': cursor});
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    if (ids.isNotEmpty) {
      final found = courses.where((c) => ids.contains(c.id)).toList();
      return CourseList(items: found, total: found.length, source: '길 © OpenStreetMap 기여자 (ODbL)');
    }
    // 서버처럼 즐겨찾기를 맨 위에 (두 묶음 안에서는 원래 순서 유지)
    final ordered = [...courses.where((c) => fav.contains(c.id)), ...courses.where((c) => !fav.contains(c.id))];
    // 서버처럼 cursor(앞에서 받은 개수) 자리부터 size 개, 남았으면 다음 cursor
    final start = int.parse(cursor ?? '0');
    final all = total ?? courses.length;
    return CourseList(
      items: ordered.skip(start).take(size).toList(),
      total: all,
      source: '길 © OpenStreetMap 기여자 (ODbL)',
      nextCursor: start + size < ordered.length ? '${start + size}' : null,
    );
  }

  @override
  Future<Course> getCourse(int id) async {
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    if (id == 404) throw const ApiException('코스를 찾을 수 없습니다.', statusCode: 404);
    final notes = detailAccess == null ? <Map<String, String>>[] : [
      {'text': '문석이오름 — 땅 주인이 출입을 막고 있어요', 'source': 'https://news.example/1', 'checked': '2026-12-03'},
      {'text': "OpenStreetMap 에 '출입 금지·사유'로 표시된 길을 약 160m 지나요", 'source': 'OpenStreetMap', 'checked': '2026-12-03'},
    ];
    final json = courseJson(id: id, withPath: true, access: detailAccess, accessNotes: notes);
    if (withShort) json['short_options'] = [shortOptionJson(2), shortOptionJson(3)];
    return Course.fromJson(json);
  }

  /// 코스 상세에 짧게 달리기 후보(2km · 3km 왕복)를 붙일지, 줄인 코스 받기를 실패시킬지
  bool withShort = false;
  bool shortFail = false;
  final List<int> shortCalls = [];

  @override
  Future<Course> getShortCourse(int id, int km) async {
    shortCalls.add(km);
    if (fail || shortFail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    return Course.fromJson(shortCourseJson(id: id, km: km));
  }

  /// 오프라인 저장이 받는 코스 상세 응답 그대로 (getCourse 와 같은 내용)
  final List<int> courseJsonCalls = [];

  @override
  Future<Map<String, dynamic>> getCourseJson(int id) async {
    courseJsonCalls.add(id);
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    if (id == 404) throw const ApiException('코스를 찾을 수 없습니다.', statusCode: 404);
    return courseJson(id: id, withPath: true, access: detailAccess);
  }

  @override
  Future<List<String>> getOreumNames() async => names;

  // ---- 오름 도장 지도의 점: pointsFail 이면 서버 오류 ----
  List<OreumPoint> oreumPoints = const [
    OreumPoint(id: 1, name: '새별오름', lat: 33.364, lng: 126.354), // courseJson 기본값(33.36, 126.35)의 via_oreums 위치
    OreumPoint(id: 2, name: '다랑쉬오름', lat: 33.477, lng: 126.818),
  ];
  bool pointsFail = false;
  int pointsCalls = 0;

  @override
  Future<List<OreumPoint>> getOreumPoints() async {
    pointsCalls++;
    if (pointsFail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    return oreumPoints;
  }

  // ---- 출발점 근처: nearbyFail 이면 서버 오류, nearbyEmpty 면 빈 목록, 아니면 nearbyJson 모양 ----
  bool nearbyFail = false;
  bool nearbyEmpty = false;
  final List<(double, double)> nearbyCalls = [];

  @override
  Future<Nearby> getNearby(double lat, double lng) async {
    nearbyCalls.add((lat, lng));
    if (fail || nearbyFail) throw const ApiException('서버에 연결할 수 없어요.', statusCode: 503);
    return Nearby.fromJson(nearbyJson(empty: nearbyEmpty));
  }

  // ---- 오늘 달리기 날씨: weatherFail 이면 서버 오류, 아니면 weatherJson 모양 ----
  bool weatherFail = false;
  final List<(double, double)> weatherCalls = [];

  @override
  Future<Weather> getWeather(double lat, double lng) async {
    weatherCalls.add((lat, lng));
    if (fail || weatherFail) throw const ApiException('날씨 정보를 잠시 가져올 수 없어요.', statusCode: 503);
    return Weather.fromJson(weatherJson());
  }

  // ---- 오늘 달리기 좋은 코스: todayFail 이면 날씨 없음(503), 아니면 todayItems 를 바람 부는 날 답으로 ----
  // (기본은 빈 목록이라 카드가 숨음 — 다른 화면 시험에서 같은 코스 이름이 두 번 보이지 않게)
  bool todayFail = false;
  List<CourseSummary> todayItems = const [];
  final List<(double, double)> todayCalls = [];

  @override
  Future<TodayCourses> getTodayCourses(double lat, double lng) async {
    todayCalls.add((lat, lng));
    if (fail || todayFail) throw const ApiException('날씨 정보를 잠시 가져올 수 없어요.', statusCode: 503);
    return TodayCourses(
      level: 'caution',
      reason: '바람이 강해 짧고 완만한 코스를 골랐어요.',
      now: Weather.fromJson(weatherJson()).now,
      items: todayItems,
      source: '날씨 © Open-Meteo (CC BY 4.0)',
    );
  }

  // ---- 코치 챗봇: 질문을 기록하고, 코스 2개를 추천하는 규칙 답 ----
  // chatUsage: GET /chat/usage 답(null 이면 서버에 못 닿음). chatStatus: 402 등 서버가 거절할 때
  final List<({String message, List<ChatTurn> history, String deviceId, String ownKey})> chatCalls = [];
  ChatUsage? chatUsage;
  int? chatStatus;
  Map<String, dynamic>? chatUsageInReply;

  @override
  Future<ChatUsage?> getChatUsage(String deviceId) async => fail ? null : chatUsage;

  @override
  Future<ChatReply> postChat({
    required String message,
    required String deviceId,
    String ownKey = '',
    List<ChatTurn> history = const [],
    double? lat,
    double? lng,
  }) async {
    chatCalls.add((message: message, history: history, deviceId: deviceId, ownKey: ownKey));
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    if (chatStatus == 402) throw const ApiException('무료 3번을 다 썼어요. 본인 Gemini 키를 넣으면 계속 쓸 수 있어요.', statusCode: 402);
    return ChatReply.fromJson({
      if (chatUsageInReply != null) 'usage': chatUsageInReply,
      'mode': 'rule',
      'answer': '제주시 · 쉬움 조건으로 코스 2개를 골랐어요.',
      'conditions': {'band': '', 'difficulty': '쉬움', 'area': '제주시', 'max_minutes': 60, 'keyword': ''},
      'courses': [
        courseJson(id: 3, name: '가삿기오름 둘레 코스', difficulty: '쉬움', access: '확인 안 됨')..['reason'] = '오르막이 적어요',
        courseJson(id: 4, name: '오등봉 둘레 코스', difficulty: '쉬움', access: '확인 안 됨')..['reason'] = '',
      ],
    });
  }

  // ---- 아트런: 도형 2개(귤 · 하트), 구역 2개. 하트는 나 구역에 후보가 없음 ----
  final List<Map<String, String>> artCalls = [];

  @override
  Future<ArtShapes> getArtShapes() async {
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    return ArtShapes.fromJson({'shapes': artShapesJson, 'zones': artZonesJson});
  }

  @override
  Future<ArtRun> getArtrun({String shape = '', String word = '', String zone = '', String exclude = ''}) async {
    artCalls.add({'shape': shape, 'word': word, 'zone': zone, 'exclude': exclude});
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    var key = shape;
    if (word.isNotEmpty) {
      key = word.contains('귤') ? 'gyul' : (word.contains('사랑') ? 'heart' : '');
      if (key.isEmpty) throw const ApiException('맞는 도형이 없어요.', statusCode: 404);
    }
    if (key.isEmpty) key = exclude == 'gyul' ? 'heart' : 'gyul'; // 아무 도형(빼라는 것 말고)
    final z = artZonesJson.firstWhere((x) => x['key'] == (zone.isEmpty ? 'a' : zone));
    final cands = key == 'heart' && z['key'] == 'b' ? <Map<String, Object?>>[] : [for (var r = 1; r <= 3; r++) artCandJson(r)];
    return ArtRun.fromJson({'shape': artShapesJson.firstWhere((x) => x['key'] == key), 'zone': z, 'candidates': cands, 'source': '길 © OpenStreetMap'});
  }
  @override
  Future<ArtRun> getArtrunNear({required double lat, required double lng, String exclude = ''}) async {
    artCalls.add({'near': '$lat,$lng', 'exclude': exclude});
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    final key = exclude == 'heart' ? 'gyul' : 'heart';
    return ArtRun.fromJson({
      'shape': artShapesJson.firstWhere((x) => x['key'] == key),
      'zone': {'key': 'near', 'name': '내 위치', 'lat': lat, 'lng': lng},
      'candidates': [for (var r = 1; r <= 2; r++) artCandJson(r)..['big_road_pct'] = null],
      'source': '길 © OpenStreetMap',
    });
  }

  // ---- 코스 별점 후기: 남의 후기 [otherReviews] + 토큰 [validToken] 사용자의 내 후기 [myReview] ----
  List<Review> otherReviews = [];
  Review? myReview;
  String validToken = 'local-dev-token';
  final List<Map<String, Object?>> reviewCalls = [];

  @override
  Future<ReviewList> getReviews(int courseId, {String? token, int size = 20}) async {
    reviewCalls.add({'get': courseId, 'token': token});
    if (fail) throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    final me = token == validToken ? myReview : null;
    final all = [?myReview, ...otherReviews];
    final avg = all.isEmpty ? null : (all.fold<double>(0, (a, r) => a + r.rating) / all.length * 10).round() / 10;
    return ReviewList(
      items: [for (final r in all) r == myReview ? _copy(r, mine: me != null) : r],
      total: all.length,
      ratingAvg: avg,
      reviewCount: all.length,
      mine: me == null ? null : _copy(me, mine: true),
    );
  }

  @override
  Future<Review> putMyReview(int courseId, {required String token, required double rating, String body = '', String nickname = ''}) async {
    reviewCalls.add({'put': courseId, 'token': token, 'rating': rating, 'body': body, 'nickname': nickname});
    if (token != validToken) throw const ApiException('로그인이 필요해요.', statusCode: 401);
    myReview = Review(id: 99, courseId: courseId, nickname: nickname.isEmpty ? '러너' : nickname, rating: rating, body: body,
        createdAt: '2026-12-03T09:00:00+00:00', updatedAt: '2026-12-03T09:00:00+00:00', mine: true);
    return myReview!;
  }

  @override
  Future<void> deleteMyReview(int courseId, {required String token}) async {
    reviewCalls.add({'delete': courseId, 'token': token});
    if (token != validToken) throw const ApiException('로그인이 필요해요.', statusCode: 401);
    myReview = null;
  }

  Review _copy(Review r, {required bool mine}) => Review(id: r.id, courseId: r.courseId, nickname: r.nickname, rating: r.rating,
      body: r.body, createdAt: r.createdAt, updatedAt: r.updatedAt, mine: mine);
}

const artShapesJson = [
  {'key': 'gyul', 'name': '귤', 'words': ['귤', '감귤'], 'outline': [[0.5, 0.0], [1.0, 0.5], [0.5, 1.0], [0.0, 0.5], [0.5, 0.0]]},
  {'key': 'heart', 'name': '하트', 'words': ['하트', '사랑'], 'outline': [[0.5, 0.0], [1.0, 0.7], [0.5, 0.8], [0.0, 0.7], [0.5, 0.0]]},
];
const artZonesJson = [
  {'key': 'a', 'name': '가 구역', 'lat': 33.5, 'lng': 126.5},
  {'key': 'b', 'name': '나 구역', 'lat': 33.25, 'lng': 126.56},
];

Map<String, Object?> artCandJson(int rank) => {
  'rank': rank, 'score': 90 - rank * 5, 'distance_m': 6000 + rank * 500, 'big_road_pct': rank == 3 ? 35 : 10,
  'minutes': 39, 'kcal': 400, 'start_lat': 33.5, 'start_lng': 126.5,
  'path': [[126.5, 33.5], [126.51, 33.5], [126.51, 33.51], [126.5, 33.5]],
  'target': [[126.5, 33.5], [126.51, 33.5], [126.51, 33.51], [126.5, 33.5]],
};

/// 테스트용 출발점 근처 (docs/api.md 의 GET /nearby 모양)
Map<String, dynamic> nearbyJson({bool empty = false}) => {
  'items': empty
      ? []
      : [
          {'kind': 'parking', 'name': '새별오름 주차장', 'lat': 33.366, 'lng': 126.357, 'distance_m': 85},
          {'kind': 'toilet', 'name': '화장실', 'lat': 33.3662, 'lng': 126.3575, 'distance_m': 120},
          {'kind': 'bus_stop', 'name': '새별오름', 'lat': 33.3671, 'lng': 126.3602, 'distance_m': 1000},
        ],
  'radius_m': 1000,
  'source': '© OpenStreetMap 기여자 (ODbL)',
};

/// 테스트용 날씨 (docs/api.md 의 GET /weather 모양)
Map<String, dynamic> weatherJson({String level = 'caution'}) => {
  'now': {'time': '2026-12-03T15:20', 'label': '구름 조금', 'icon': 'cloud', 'temp': 12.6, 'feels': 9.8, 'wind_ms': 6.2, 'gust_ms': 11.0, 'rain_prob': null},
  'hours': [
    for (var h = 16; h < 22; h++) {'time': '2026-12-03T$h:00', 'label': '흐림', 'icon': h < 18 ? 'cloud' : 'rain', 'temp': 11.0, 'wind_ms': 5.0, 'rain_prob': h * 2},
  ],
  'level': level,
  'advice': '바람이 조금 강해요(초속 6m, 돌풍 11m). 오름 꼭대기는 더 세니 바람막이를 챙기세요.',
  'sun': {'sunrise': '2026-12-03T07:22', 'sunset': '2026-12-03T17:32'},
  'source': '날씨 © Open-Meteo (CC BY 4.0)',
};

/// 짧게 달리기 후보 하나 (docs/api.md 의 short_options 항목)
Map<String, dynamic> shortOptionJson(int km) => {
  'km': km,
  'distance_m': km * 1000,
  'ascent_m': km * 5,
  'max_grade': 4.0,
  'difficulty': '쉬움',
  'minutes': km * 7,
  'kcal': km * 67,
};

/// 줄인 코스 (GET /courses/{id}/short): 북쪽으로 km/2 갔다가 같은 길로 돌아오는 왕복
Map<String, dynamic> shortCourseJson({int id = 1, int km = 2, double lat = 33.36, double lng = 126.35}) {
  final half = km / 2 / 111.195; // 위도 1° ≈ 111.195km
  return courseJson(id: id, lat: lat, lng: lng, withPath: true)
    ..addAll(shortOptionJson(km)..remove('km'))
    ..addAll({
      'path': [
        [lng, lat],
        [lng, lat + half],
        [lng, lat],
      ],
      'profile': [
        [0, 100],
        [km * 500, 105],
        [km * 1000, 100],
      ],
      'short_km': km,
      'short_options': <Object>[],
    });
}
