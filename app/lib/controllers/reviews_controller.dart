import 'package:flutter/foundation.dart';

import '../api/api_client.dart';
import '../auth/auth_service.dart';
import '../format.dart';
import '../models/review.dart';
import 'safe_notifier.dart';

/// 서버가 받는 길이(docs/api.md): 넘으면 422 라 입력 칸에서 미리 막습니다.
const int nicknameMax = 20;
const int reviewBodyMax = 500;

/// 코스 상세의 "별점 후기" 칸 상태: 목록 · 평균 · 내 후기 · 쓰기/고치기/지우기.
/// 로그인 상태([auth])가 바뀌면 내 후기를 다시 받으려고 목록을 새로 불러옵니다.
class ReviewsController extends ChangeNotifier with SafeNotifier {
  ReviewsController({required this.api, required this.auth, required this.courseId}) {
    auth.addListener(_onAuth);
  }

  final ApiClient api;
  final AuthService auth;
  final int courseId;

  List<Review> items = [];
  int total = 0;
  double? ratingAvg;
  int reviewCount = 0;
  Review? mine;
  bool loading = true;
  String? error;

  /// 저장·지우기 중이면 버튼을 잠금
  bool saving = false;

  /// 저장·지우기 실패 글 (목록 오류와 따로 — 쓰던 글은 그대로 둠)
  String? saveError;

  bool? _wasLoggedIn;
  int _requestId = 0;

  void _onAuth() {
    if (_wasLoggedIn == auth.loggedIn) return; // 토큰 갱신만 된 것은 무시
    _wasLoggedIn = auth.loggedIn;
    load();
  }

  Future<void> load() async {
    _wasLoggedIn = auth.loggedIn;
    final id = ++_requestId;
    loading = true;
    error = null;
    notifyListeners();
    try {
      final list = await api.getReviews(courseId, token: auth.accessToken);
      if (isDisposed || id != _requestId) return;
      items = list.items;
      total = list.total;
      ratingAvg = list.ratingAvg;
      reviewCount = list.reviewCount;
      mine = list.mine;
    } on ApiException catch (e) {
      if (isDisposed || id != _requestId) return;
      error = e.message;
    }
    loading = false;
    notifyListeners();
  }

  /// 내 후기 쓰기·고치기. 성공하면 true (목록·평균을 다시 받음)
  Future<bool> save({required double rating, String body = '', String nickname = ''}) async {
    final token = auth.accessToken;
    if (token == null || saving) return false;
    saving = true;
    saveError = null;
    notifyListeners();
    try {
      await api.putMyReview(courseId,
          token: token, rating: roundRating(rating), body: _cut(body.trim(), reviewBodyMax), nickname: _cut(nickname.trim(), nicknameMax));
      if (isDisposed) return false;
      saving = false;
      await load();
      return true;
    } on ApiException catch (e) {
      if (isDisposed) return false;
      saveError = e.statusCode == 401 ? '로그인이 풀렸어요. 다시 로그인해 주세요.' : e.message;
      saving = false;
      notifyListeners();
      return false;
    }
  }

  /// 내 후기 지우기. 성공하면 true
  Future<bool> remove() async {
    final token = auth.accessToken;
    if (token == null || saving) return false;
    saving = true;
    saveError = null;
    notifyListeners();
    try {
      await api.deleteMyReview(courseId, token: token);
      if (isDisposed) return false;
      saving = false;
      await load();
      return true;
    } on ApiException catch (e) {
      if (isDisposed) return false;
      saveError = e.statusCode == 401 ? '로그인이 풀렸어요. 다시 로그인해 주세요.' : e.message;
      saving = false;
      notifyListeners();
      return false;
    }
  }

  static String _cut(String s, int max) => s.length > max ? s.substring(0, max) : s;

  @override
  void dispose() {
    auth.removeListener(_onAuth);
    super.dispose();
  }
}
