import 'dart:convert';

// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:jeju_hanbakwi/api/api_client.dart';
import 'package:jeju_hanbakwi/app.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/brand.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/courses_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/controllers/reviews_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/format.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/models/review.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/screens/course_detail_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/widgets/course_card.dart';

import 'support.dart';

/// 별점 후기 · 정렬 3종 · 즐겨찾기 맨 위 · 로그인(로컬 테스트)
void main() {
  Review review({int id = 1, double rating = 4, String nickname = '새별러너', String body = '좋아요'}) => Review(
      id: id, courseId: 1, nickname: nickname, rating: rating, body: body, updatedAt: '2026-12-03T09:00:00+00:00');

  group('별점 계산 (format.dart)', () {
    test('roundRating: 0.5 단위로 반올림하고 0~5 안으로', () {
      expect(roundRating(4.2), 4.0);
      expect(roundRating(4.3), 4.5);
      expect(roundRating(4.75), 5.0);
      expect(roundRating(-1), 0.0);
      expect(roundRating(7), 5.0);
    });

    test('starFills: 별 다섯 개가 얼마나 찰지', () {
      expect(starFills(4.5), [1, 1, 1, 1, 0.5]);
      expect(starFills(0), [0, 0, 0, 0, 0]);
      expect(starFills(4.2), [1, 1, 1, 1, 0]); // 평균은 반올림해서 그림
      expect(starFills(2.5), [1, 1, 0.5, 0, 0]);
    });

    test('ratingFromTap: 왼쪽 반은 반 개, 오른쪽 반은 한 개', () {
      expect(ratingFromTap(0, leftHalf: true), 0.5);
      expect(ratingFromTap(2, leftHalf: false), 3.0);
      expect(ratingFromTap(4, leftHalf: true), 4.5);
    });

    test('formatRatingSummary: "★4.5 (3)", 후기 없으면 빈 글', () {
      expect(formatRatingSummary(4.5, 3), '★4.5 (3)');
      expect(formatRatingSummary(4, 1), '★4.0 (1)');
      expect(formatRatingSummary(null, 0), '');
      expect(formatRatingSummary(3.0, 0), '');
    });

    test('정렬 선택지: 기존 4개 + 번호 순 · 가나다 순 · 별점 순', () {
      expect([for (final s in sorts) s.value], ['near', 'easy', 'short', 'long', 'no', 'name', 'rating']);
    });
  });

  group('자료 모양', () {
    test('코스: rating_avg · review_count, 옛 서버(칸 없음)는 후기 없음', () {
      final c = CourseSummary.fromJson({...courseJson(), 'rating_avg': 4.5, 'review_count': 3});
      expect(c.ratingAvg, 4.5);
      expect(c.reviewCount, 3);
      final old = CourseSummary.fromJson(courseJson());
      expect(old.ratingAvg, isNull);
      expect(old.reviewCount, 0);
      expect(Course.fromJson({...courseJson(withPath: true), 'rating_avg': 4, 'review_count': 1}).ratingAvg, 4.0);
    });

    test('후기 목록: mine 이 있거나 없거나', () {
      final r = {'id': 7, 'course_id': 12, 'nickname': '새별러너', 'rating': 4.5, 'body': '좋아요', 'created_at': '2026-12-03T09:00:00+00:00', 'updated_at': '2026-12-03T09:00:00+00:00', 'mine': true};
      final list = ReviewList.fromJson({'items': [r], 'total': 1, 'rating_avg': 4.5, 'review_count': 1, 'mine': r});
      expect(list.items.single.rating, 4.5);
      expect(list.mine?.mine, isTrue);
      expect(list.items.single.dateLabel, startsWith('2026.12.0'));
      expect(ReviewList.fromJson({'items': [], 'total': 0, 'rating_avg': null, 'review_count': 0, 'mine': null}).mine, isNull);
    });
  });

  group('ApiClient', () {
    http.Response json(Object? body, [int status = 200]) =>
        http.Response.bytes(utf8.encode(jsonEncode(body)), status, headers: {'content-type': 'application/json'});

    test('getCourses: 즐겨찾기를 fav= 로 (없으면 보내지 않음)', () async {
      late Uri asked;
      final api = ApiClient(baseUrl: 'http://api', client: MockClient((req) async {
        asked = req.url;
        return json({'items': [], 'total': 0, 'source': ''});
      }));
      await api.getCourses(sort: 'rating', fav: [12, 40]);
      expect(asked.queryParameters['fav'], '12,40');
      expect(asked.queryParameters['sort'], 'rating');
      await api.getCourses();
      expect(asked.queryParameters.containsKey('fav'), isFalse);
    });

    test('후기: 목록은 토큰을 헤더로(있을 때만), 쓰기는 PUT 본문, 지우기는 204', () async {
      final asked = <http.Request>[];
      final api = ApiClient(baseUrl: 'http://api', client: MockClient((req) async {
        asked.add(req);
        if (req.method == 'DELETE') return http.Response('', 204);
        if (req.method == 'PUT') {
          return json({'id': 1, 'course_id': 5, 'nickname': '러너', 'rating': 3.5, 'body': '', 'created_at': '', 'updated_at': '', 'mine': true});
        }
        return json({'items': [], 'total': 0, 'rating_avg': null, 'review_count': 0, 'mine': null});
      }));
      await api.getReviews(5);
      expect(asked.last.url.path, '/courses/5/reviews');
      expect(asked.last.headers.containsKey('Authorization'), isFalse);
      await api.getReviews(5, token: 'tok');
      expect(asked.last.headers['Authorization'], 'Bearer tok');

      final saved = await api.putMyReview(5, token: 'tok', rating: 3.5, body: ' 좋아요 ', nickname: '러너');
      expect(asked.last.method, 'PUT');
      expect(asked.last.url.path, '/courses/5/reviews/mine');
      expect(jsonDecode(asked.last.body), {'rating': 3.5, 'body': '좋아요', 'nickname': '러너'});
      expect(saved.mine, isTrue);

      await api.deleteMyReview(5, token: 'tok');
      expect(asked.last.method, 'DELETE');
      expect(asked.last.headers['Authorization'], 'Bearer tok');
    });

    test('정지된 계정(403)은 서버 안내 글을 그대로 담아 알려 줌', () async {
      final api = ApiClient(baseUrl: 'http://api', client: MockClient((req) async {
        return http.Response(jsonEncode({'detail': '이용이 정지된 계정이라 후기를 쓸 수 없어요.'}), 403,
            headers: {'content-type': 'application/json; charset=utf-8'});
      }));
      await expectLater(
        api.putMyReview(5, token: 'tok', rating: 4),
        throwsA(isA<ApiException>()
            .having((e) => e.statusCode, 'statusCode', 403)
            .having((e) => e.message, 'message', '이용이 정지된 계정이라 후기를 쓸 수 없어요.')),
      );
    });
  });

  group('CoursesController: 즐겨찾기 맨 위', () {
    test('처음부터 fav 를 넘기고, 바뀌면 다시 받음 (같으면 그대로, 고른 코스가 있으면 보류)', () async {
      final api = FakeApi(courses: [course(id: 1), course(id: 2), course(id: 3)]);
      final c = CoursesController(api: api, fav: [3]);
      await c.reload();
      expect(api.calls.last['fav'], [3]);
      expect(c.items.first.id, 3);

      await c.setSort('name');
      expect(api.calls.last, containsPair('sort', 'name'));
      expect(api.calls.last['fav'], [3]); // 정렬을 바꿔도 즐겨찾기는 계속 맨 위

      final before = api.calls.length;
      await c.setFav([3]);
      expect(api.calls.length, before);

      await c.setFav([2, 3]);
      expect(api.calls.last['fav'], [2, 3]);
      expect(c.items.take(2).map((x) => x.id), [2, 3]);

      await c.pick(c.items.last);
      final picked = api.calls.length;
      await c.setFav([1]);
      expect(api.calls.length, picked); // 지도에서 고른 동안에는 다시 받지 않음
      await c.unpick();
      expect(api.calls.last['fav'], [1]);
      c.dispose();
    });
  });

  group('AuthService (로컬 테스트 로그인)', () {
    test('설정이 없으면 로그인할 수 없음', () async {
      final a = AuthService.disabled();
      expect(a.canDevLogin, isFalse);
      a.signInDev();
      expect(a.loggedIn, isFalse);
      expect(await a.signInWithGoogle(), isFalse);
    });

    test('DEV_LOGIN_TOKEN 이 있으면 그 토큰으로 로그인·로그아웃', () async {
      final a = AuthService(devToken: 'local-dev-token');
      a.signInDev();
      expect(a.accessToken, 'local-dev-token');
      expect(a.label, '로컬 테스트 사용자');
      await a.signOut();
      expect(a.loggedIn, isFalse);
    });

    test('돌아올 주소: 앱은 딥링크, 웹은 열린 주소', () {
      expect(loginRedirectUrl(isWeb: false, base: Uri.parse('http://x')), appLoginCallback);
      expect(loginRedirectUrl(isWeb: true, base: Uri.parse('http://localhost:5000/#/a')), 'http://localhost:5000');
    });

    test('로그인 한 줄: 로그인했으면 누구인지, 설정 있으면 로그인 권유, 없으면 준비 중', () {
      expect(loginStatusLine(enabled: true, loggedIn: true, label: 'a@b.com'), '로그인: a@b.com');
      expect(loginStatusLine(enabled: true, loggedIn: false, label: ''), LoginText.canSignIn);
      expect(loginStatusLine(enabled: false, loggedIn: false, label: ''), LoginText.soon);
    });
  });

  group('ReviewsController', () {
    test('로그인 전엔 mine 없음 → 로그인하면 다시 받아 내 후기 → 쓰기 → 고치기 → 지우기', () async {
      final api = FakeApi()..otherReviews = [review(id: 1, rating: 4)];
      final auth = AuthService(devToken: 'local-dev-token');
      final c = ReviewsController(api: api, auth: auth, courseId: 1);
      await c.load();
      expect(c.mine, isNull);
      expect(c.reviewCount, 1);
      expect(api.reviewCalls.last['token'], isNull);

      auth.signInDev(); // 로그인 상태가 바뀌면 스스로 다시 받음
      await Future<void>.delayed(Duration.zero);
      expect(api.reviewCalls.last['token'], 'local-dev-token');

      expect(await c.save(rating: 4.3, nickname: ' 오름러 ', body: '바람이 좋아요'), isTrue);
      expect(api.reviewCalls.firstWhere((x) => x.containsKey('put'))['rating'], 4.5); // 0.5 단위로 맞춰 보냄
      expect(c.mine?.nickname, '오름러');
      expect(c.reviewCount, 2);
      expect(c.ratingAvg, 4.3); // (4 + 4.5) / 2 = 4.25 → 4.3

      expect(await c.save(rating: 2, nickname: '오름러'), isTrue);
      expect(c.mine?.rating, 2.0);
      expect(c.reviewCount, 2); // 한 사람 하나 — 고쳐짐

      expect(await c.remove(), isTrue);
      expect(c.mine, isNull);
      expect(c.reviewCount, 1);
      c.dispose();
    });

    test('토큰이 틀리면(401) 다시 로그인 안내, 서버가 꺼지면 목록 오류', () async {
      final api = FakeApi()..validToken = 'other';
      final auth = AuthService(devToken: 'local-dev-token')..signInDev();
      final c = ReviewsController(api: api, auth: auth, courseId: 1);
      await c.load();
      expect(await c.save(rating: 3), isFalse);
      expect(c.saveError, contains('다시 로그인'));
      api.fail = true;
      await c.load();
      expect(c.error, contains('서버에 연결할 수 없어요'));
      c.dispose();
    });

    test('로그인 안 했으면 쓰기를 부르지 않음', () async {
      final api = FakeApi();
      final c = ReviewsController(api: api, auth: AuthService.disabled(), courseId: 1);
      expect(await c.save(rating: 3), isFalse);
      expect(api.reviewCalls.where((x) => x.containsKey('put')), isEmpty);
      c.dispose();
    });
  });

  group('화면', () {
    void tallView(WidgetTester tester) {
      tester.view.physicalSize = const Size(1800, 9000);
      tester.view.devicePixelRatio = 2.6;
      addTearDown(tester.view.reset);
    }

    Widget detail(FakeApi api, AuthService auth) => AppScope(
      api: api,
      history: MemorySearchHistoryStore(),
      marks: CourseMarksController(store: MemoryCourseMarksStore()),
      profile: ProfileController(store: MemoryProfileStore()),
      auth: auth,
      child: MaterialApp(theme: buildTheme(), home: const CourseDetailScreen(courseId: 1)),
    );

    Future<void> settle(WidgetTester tester) async {
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
    }

    testWidgets('코스 카드: 후기가 있으면 ★4.5 (3), 없으면 숨김', (tester) async {
      tallView(tester);
      final rated = CourseSummary.fromJson({...courseJson(id: 1), 'rating_avg': 4.5, 'review_count': 3});
      await tester.pumpWidget(AppScope(
        api: FakeApi(),
        history: MemorySearchHistoryStore(),
        marks: CourseMarksController(store: MemoryCourseMarksStore()),
        profile: ProfileController(store: MemoryProfileStore()),
        auth: AuthService.disabled(),
        child: MaterialApp(theme: buildTheme(), home: Scaffold(body: Column(children: [
          CourseCard(course: rated, onTap: () {}),
          CourseCard(course: course(id: 2, name: '후기 없는 코스'), onTap: () {}),
        ]))),
      ));
      expect(find.text('4.5 (3)'), findsOneWidget);
      expect(find.byIcon(Icons.star_rounded), findsOneWidget);
    });

    testWidgets('코스 상세: 로그인 설정이 없으면 안내 (테스트 로그인 버튼도 없음)', (tester) async {
      tallView(tester);
      await tester.pumpWidget(detail(FakeApi()..otherReviews = [review(rating: 4.5, body: '해 질 녘에 좋아요')], AuthService.disabled()));
      await settle(tester);
      expect(find.text('별점 후기'), findsOneWidget);
      expect(find.text('4.5 (1)'), findsOneWidget);
      expect(find.text('해 질 녘에 좋아요'), findsOneWidget);
      expect(find.text(LoginText.notConfigured), findsOneWidget);
      expect(find.text(LoginText.devLogin), findsNothing);
      expect(find.text('후기 쓰기'), findsNothing);
    });

    testWidgets('코스 상세: 로컬 테스트 로그인 → 별 반 개 눌러 후기 쓰기 → 고치기 → 지우기', (tester) async {
      tallView(tester);
      final api = FakeApi();
      await tester.pumpWidget(detail(api, AuthService(devToken: 'local-dev-token')));
      await settle(tester);
      expect(find.text('아직 후기가 없어요'), findsOneWidget);

      await tester.tap(find.text(LoginText.devLogin));
      await settle(tester);
      expect(find.text('로컬 테스트 사용자(으)로 로그인했어요'), findsOneWidget);

      await tester.tap(find.text('후기 쓰기'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('star-3-l'))); // 넷째 별 왼쪽 반 → 3.5
      await tester.pump();
      expect(find.text('3.5점'), findsOneWidget);
      await tester.enterText(find.byKey(const ValueKey('review-nickname')), '새별러너');
      await tester.enterText(find.byKey(const ValueKey('review-body')), '노을이 예뻐요');
      await tester.tap(find.text('저장'));
      await tester.pumpAndSettle();
      expect(api.myReview?.rating, 3.5);
      expect(find.text('내 후기 · 새별러너'), findsOneWidget);
      expect(find.text('노을이 예뻐요'), findsOneWidget);
      expect(find.text('3.5 (1)'), findsOneWidget);

      await tester.tap(find.text('고치기'));
      await tester.pumpAndSettle();
      expect(find.text('내 후기 고치기'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('star-4-r'))); // 다섯째 별 오른쪽 → 5
      await tester.tap(find.text('저장'));
      await tester.pumpAndSettle();
      expect(api.myReview?.rating, 5.0);
      expect(find.text('5.0 (1)'), findsOneWidget);

      await tester.tap(find.text('지우기'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('지우기').last); // 확인 창
      await tester.pumpAndSettle();
      expect(api.myReview, isNull);
      expect(find.text('후기 쓰기'), findsOneWidget);
      expect(find.text('아직 후기가 없어요'), findsOneWidget);
    });

    testWidgets('코스 찾기: 별점 순을 고르고, ♥ 를 바꾸면 그 코스가 맨 위로 다시 받음', (tester) async {
      tester.view.physicalSize = const Size(1800, 6500);
      tester.view.devicePixelRatio = 2.6;
      addTearDown(tester.view.reset);
      final api = FakeApi(courses: [course(id: 1, name: '코스 하나'), course(id: 2, name: '코스 둘'), course(id: 3, name: '코스 셋')]);
      final store = MemoryCourseMarksStore((fav: [3], ran: <int>[]));
      await tester.pumpWidget(JejuApp(api: api, history: MemorySearchHistoryStore(), marksStore: store));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      // "내 코스" 탭(ids=)의 호출은 빼고 코스 찾기 목록의 마지막 호출만 봄
      Map<String, Object?> lastList() => api.calls.lastWhere((x) => (x['ids'] as List).isEmpty);
      expect(lastList()['fav'], [3]);

      await tester.tap(find.text('가까운 순'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('별점 순').last);
      await tester.pumpAndSettle();
      expect(lastList(), containsPair('sort', 'rating'));
      expect(lastList()['fav'], [3]);

      // 상세에서 ♥ 를 누른 것과 같음: 앱 전체가 함께 쓰는 marks 를 바꿈
      final marks = AppScope.of(tester.element(find.text('코스 둘').first)).marks;
      marks.toggleFav(2);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(lastList()['fav'], [2, 3]);
      expect(lastList(), containsPair('sort', 'rating'));
      final firstCard = tester.widget<CourseCard>(find.byType(CourseCard).first);
      expect(firstCard.course.id, 2);
    });
  });
}
