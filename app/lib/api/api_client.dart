// 서버와 통하는 유일한 문: 화면과 컨트롤러는 http 를 직접 부르지 않고 여기 메서드만 씁니다.
// 새 서버 주소를 쓰려면 docs/api.md 를 먼저 고치고 이 파일에 메서드를 하나 더하세요.

import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config.dart';
import '../format.dart';
import '../models/artrun.dart';
import '../models/chat.dart';
import '../models/course.dart';
import '../models/oreum_point.dart';
import '../models/nearby.dart';
import '../models/weather.dart';
import '../models/review.dart';

/// 서버가 돌려준 오류(또는 서버에 닿지 못한 상황)를 한국어 메시지로 담습니다.
class ApiException implements Exception {
  final String message;
  final int? statusCode; // 서버에 닿지 못했으면 null

  const ApiException(this.message, {this.statusCode});

  bool get isNotFound => statusCode == 404;

  @override
  String toString() => message;
}

/// 서버(FastAPI)와 통하는 **유일한 문**. docs/api.md 의 주소를 하나씩 메서드로 만들었습니다.
/// 서버 오류는 모두 한국어 메시지를 담은 [ApiException] 으로 바뀌어 나옵니다.
/// [client] 를 밖에서 넣을 수 있게 해 두면 테스트에서 가짜 서버를 꽂을 수 있습니다.
class ApiClient {
  final http.Client _client;
  final String baseUrl;

  ApiClient({http.Client? client, String? baseUrl})
      : _client = client ?? http.Client(),
        baseUrl = baseUrl ?? Config.apiUrl;

  /// 오름 러닝 코스 목록 `GET /courses` (거리 칩 · 난이도 · 정렬 · 기준 위치 · 검색어 · 개수 · cursor)
  /// [cursor]: "더 보기" 때 앞 응답의 nextCursor 를 그대로(처음엔 null). 조건은 첫 묶음과 똑같이 보내야 이어집니다.
  Future<CourseList> getCourses({
    String band = '',
    String difficulty = '',
    String sort = 'near',
    double? lat,
    double? lng,
    String q = '',
    int? oreumId,
    int size = 10,
    List<int> ids = const [], // 내 코스: 이 번호의 코스만
    List<int> fav = const [], // 즐겨찾기(♥) 코스 — 서버가 고른 정렬을 지킨 채 맨 위에 둠
    String? cursor,
  }) async {
    // 비어 있는 조건은 아예 보내지 않습니다.
    final query = <String, String>{
      if (band.isNotEmpty) 'band': band,
      if (difficulty.isNotEmpty) 'difficulty': difficulty,
      'sort': sort,
      if (lat != null && lng != null) ...{'lat': '$lat', 'lng': '$lng'},
      if (q.trim().isNotEmpty) 'q': q.trim(),
      if (oreumId != null) 'oreum_id': '$oreumId',
      if (ids.isNotEmpty) 'ids': ids.join(','),
      if (fav.isNotEmpty) 'fav': fav.take(200).join(','), // 서버가 200개까지 받음
      // 목록·지도·추천은 출입 금지 코스를 빼고 받음. 내 코스(ids)는 표시한 코스를 그대로 보여 줌
      if (ids.isEmpty) 'access': listAccess.join(','),
      'size': '$size',
      if (cursor != null) 'cursor': cursor,
    };
    return CourseList.fromJson(await _get('/courses', query: query) as Map<String, dynamic>);
  }

  /// 코스 한 곳(길·높이 포함) `GET /courses/{id}`
  Future<Course> getCourse(int id) async => Course.fromJson(await getCourseJson(id));

  /// 코스를 짧게 줄인 왕복 버전 `GET /courses/{id}/short?km=` (원래 거리의 85% 이상이면 422)
  Future<Course> getShortCourse(int id, int km) async =>
      Course.fromJson(await _get('/courses/$id/short', query: {'km': '$km'}) as Map<String, dynamic>);

  /// 같은 `GET /courses/{id}` 응답을 글(JSON) 그대로 — 오프라인 저장본은 서버 응답을 고치지 않고 둡니다.
  Future<Map<String, dynamic>> getCourseJson(int id) async => await _get('/courses/$id') as Map<String, dynamic>;

  // ---- 코스 별점 후기 (쓰기·지우기는 로그인 토큰 필요) ----

  /// 후기 목록 `GET /courses/{id}/reviews`. 토큰을 주면 내 후기(mine)도 받음 (틀린 토큰이어도 401 없이 mine 만 null)
  Future<ReviewList> getReviews(int courseId, {String? token, int size = 20}) async {
    final json = await _send('GET', '/courses/$courseId/reviews', query: {'size': '$size'}, headers: _auth(token));
    return ReviewList.fromJson(json as Map<String, dynamic>);
  }

  /// 내 후기 쓰기·고치기 `PUT /courses/{id}/reviews/mine` (한 코스에 한 사람 하나 — 다시 쓰면 고쳐짐)
  Future<Review> putMyReview(int courseId, {required String token, required double rating, String body = '', String nickname = ''}) async {
    final json = await _send('PUT', '/courses/$courseId/reviews/mine',
        body: {'rating': rating, 'body': body.trim(), 'nickname': nickname.trim()}, headers: _auth(token));
    return Review.fromJson(json as Map<String, dynamic>);
  }

  /// 내 후기 지우기 `DELETE /courses/{id}/reviews/mine` (없어도 204)
  Future<void> deleteMyReview(int courseId, {required String token}) =>
      _send('DELETE', '/courses/$courseId/reviews/mine', headers: _auth(token));

  /// 로그인 토큰은 요청 헤더에만 싣습니다(주소·본문에 넣지 않음).
  Map<String, String> _auth(String? token) =>
      (token == null || token.isEmpty) ? const {} : {'Authorization': 'Bearer $token'};

  /// 러닝 코스가 지나는 오름 이름들 `GET /oreums?has_course=true` — 검색 칸 추천용
  Future<List<String>> getOreumNames() async {
    final json = await _get('/oreums', query: {'has_course': 'true'}) as Map<String, dynamic>;
    return [for (final o in (json['items'] as List)) (o as Map<String, dynamic>)['name'] as String];
  }

  /// 오름 도장 지도의 점들 `GET /oreums/points` — 러닝 코스가 실제로 지나는 오름의 번호·이름·위치(이름순)
  Future<List<OreumPoint>> getOreumPoints() async {
    final json = await _get('/oreums/points') as Map<String, dynamic>;
    return [for (final o in (json['items'] as List)) OreumPoint.fromJson(o as Map<String, dynamic>)];
  }

  /// 오늘 달리기 날씨(코스 출발점) `GET /weather` — 지금 · 앞으로 6시간 · 달리기 판단
  Future<Weather> getWeather(double lat, double lng) async =>
      Weather.fromJson(await _get('/weather', query: {'lat': '$lat', 'lng': '$lng'}) as Map<String, dynamic>);

  /// 오늘 달리기 좋은 코스 `GET /courses/today` — 기준 위치 날씨로 서버가 고른 3개 (날씨를 못 받으면 503)
  Future<TodayCourses> getTodayCourses(double lat, double lng) async =>
      TodayCourses.fromJson(await _get('/courses/today', query: {'lat': '$lat', 'lng': '$lng'}) as Map<String, dynamic>);

  /// 출발점 근처 주차장 · 화장실 · 버스 정류장 `GET /nearby` (1km 안, 가까운 순)
  Future<Nearby> getNearby(double lat, double lng) async =>
      Nearby.fromJson(await _get('/nearby', query: {'lat': '$lat', 'lng': '$lng'}) as Map<String, dynamic>);

  /// 아트런 도형·구역 목록 `GET /artrun/shapes`
  Future<ArtShapes> getArtShapes() async => ArtShapes.fromJson(await _get('/artrun/shapes') as Map<String, dynamic>);

  /// 아트런 후보 3개. 도형(shape)이나 단어(word)가 있으면 `GET /artrun`, 없으면 아무 도형 `GET /artrun/random` ("코스 생성하기")
  Future<ArtRun> getArtrun({String shape = '', String word = '', String zone = '', String exclude = ''}) async {
    final random = shape.isEmpty && word.trim().isEmpty;
    final query = <String, String>{
      if (shape.isNotEmpty) 'shape': shape,
      if (!random && shape.isEmpty) 'word': word.trim(),
      if (zone.isNotEmpty) 'zone': zone,
      if (random && exclude.isNotEmpty) 'exclude': exclude,
    };
    return ArtRun.fromJson(await _get(random ? '/artrun/random' : '/artrun', query: query) as Map<String, dynamic>);
  }

  /// 내 위치에서 출발하는 아무 도형 아트런 `GET /artrun/near` (서버가 길찾기를 몇 번 불러 몇 초 걸림)
  Future<ArtRun> getArtrunNear({required double lat, required double lng, String exclude = ''}) async {
    final query = {'lat': '$lat', 'lng': '$lng', if (exclude.isNotEmpty) 'exclude': exclude};
    // 배포 서버에서 길찾기를 여러 번 불러 20초 넘게 걸릴 때가 있어 다른 주소(30초)보다 오래 기다림
    final json = await _send('GET', '/artrun/near', query: query, timeout: const Duration(seconds: 45));
    return ArtRun.fromJson(json as Map<String, dynamic>);
  }

  /// 러닝 코스 코치 챗봇 `POST /chat`: 질문과 최근 대화를 보내면 DB 코스 중에서 고른 추천 답.
  /// 서버가 AI 에게 두 번 물어 길게는 40초 넘게 걸릴 수 있어 50초까지 기다립니다.
  /// 기기 번호(무료 3번을 셈)는 꼭, 본인 키는 있을 때만 헤더에 실어 보냅니다. 402·429 는 서버 글을 그대로 보여 줍니다.
  Future<ChatReply> postChat({
    required String message,
    required String deviceId,
    String ownKey = '',
    List<ChatTurn> history = const [],
    double? lat,
    double? lng,
  }) async {
    final body = {
      'message': message,
      'history': [for (final t in history) t.toJson()],
      if (lat != null && lng != null) ...{'lat': lat, 'lng': lng},
    };
    final json = await _send('POST', '/chat',
        body: body, headers: _chatHeaders(deviceId, ownKey), timeout: const Duration(seconds: 50));
    return ChatReply.fromJson(json as Map<String, dynamic>);
  }

  /// 이 기기의 남은 무료 횟수 `GET /chat/usage`. 실패하면 null (화면은 횟수 줄만 숨김)
  Future<ChatUsage?> getChatUsage(String deviceId) async {
    try {
      final json = await _send('GET', '/chat/usage', headers: _chatHeaders(deviceId, ''), timeout: const Duration(seconds: 10));
      return ChatUsage.fromJson(json as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  /// 키는 이 요청에만 실어 보내고 어디에도 남기지 않습니다.
  Map<String, String> _chatHeaders(String deviceId, String ownKey) =>
      {'X-Device-Id': deviceId, if (ownKey.isNotEmpty) 'X-Gemini-Key': ownKey};

  // ---- 공통 처리 ----

  Future<dynamic> _get(String path, {Map<String, String>? query}) => _send('GET', path, query: query);

  Future<dynamic> _send(
    String method,
    String path, {
    Map<String, String>? query,
    Object? body,
    Map<String, String>? headers,
    Duration timeout = const Duration(seconds: 30),
  }) async {
    final uri = Uri.parse('$baseUrl$path').replace(queryParameters: (query == null || query.isEmpty) ? null : query);
    final request = http.Request(method, uri);
    request.headers['Accept'] = 'application/json';
    if (headers != null) request.headers.addAll(headers);
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }

    final http.Response response;
    try {
      response = await http.Response.fromStream(await _client.send(request).timeout(timeout));
    } catch (_) {
      // 서버가 꺼져 있거나 주소가 틀린 경우. 앱이 죽지 않고 안내 문구를 보여 주게 합니다.
      throw const ApiException('서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');
    }

    // 한글이 깨지지 않도록 바이트를 직접 UTF-8 로 풉니다.
    final text = utf8.decode(response.bodyBytes);
    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (response.statusCode == 204 || text.isEmpty) return null;
      return jsonDecode(text);
    }
    throw ApiException(_detailOf(text, response.statusCode), statusCode: response.statusCode);
  }

  /// 오류 본문 `{detail: "..."}` 에서 설명을 꺼냅니다. 모양이 다르면 기본 문구.
  String _detailOf(String text, int status) {
    try {
      final json = jsonDecode(text);
      if (json is Map && json['detail'] is String) return json['detail'] as String;
    } catch (_) {}
    if (status == 404) return '찾을 수 없어요.';
    return '문제가 생겼어요. (오류 $status)';
  }

  void close() => _client.close();
}
