import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/controllers/course_detail_controller.dart';
import 'package:jeju_hanbakwi/controllers/courses_controller.dart';

import 'support.dart';

/// 컨트롤러 — 웹 첫 화면의 규칙과 같게 움직이는지 (화면 없이)
void main() {
  group('CoursesController', () {
    test('처음: 제주시청 기준 가까운 순 10개 + 오름 이름(추천용)', () async {
      final api = FakeApi(courses: [for (var i = 1; i <= 25; i++) course(id: i)]);
      final c = CoursesController(api: api);
      await c.start();
      expect(c.items.length, 10);
      expect(c.total, 25);
      expect(c.canMore, isTrue);
      expect(c.oreumNames, contains('새별오름'));
      expect(api.calls.last, containsPair('size', 10));
      expect(api.calls.last, containsPair('lat', 33.4996));
    });

    test('더 보기(cursor): 처음엔 cursor 없이, 다음은 받은 nextCursor 그대로 + 같은 조건, 끝이면 숨김', () async {
      final api = FakeApi(courses: [for (var i = 1; i <= 25; i++) course(id: i)]);
      final c = CoursesController(api: api);
      await c.setBand('3-5');
      expect(api.calls.last['cursor'], isNull);
      expect(c.nextCursor, '10');
      await c.more();
      expect(api.calls.last, containsPair('cursor', '10'));
      expect(api.calls.last, containsPair('band', '3-5')); // 이어 받기에도 같은 조건
      await c.more();
      expect(c.items.length, 25);
      expect(c.items.map((x) => x.id).toSet().length, 25); // 겹침·빠짐 없음
      expect(c.nextCursor, isNull);
      expect(c.canMore, isFalse);
      final before = api.calls.length;
      await c.more(); // 끝이면 더 부르지 않음
      expect(api.calls.length, before);
    });

    test('더 보기를 빠르게 두 번 눌러도 한 번만 받고 겹치지 않음', () async {
      final api = FakeApi(courses: [for (var i = 1; i <= 25; i++) course(id: i)]);
      final c = CoursesController(api: api);
      await c.reload();
      final before = api.calls.length;
      await Future.wait([c.more(), c.more()]);
      expect(api.calls.length, before + 1);
      expect(c.items.length, 20);
      expect(c.items.map((x) => x.id).toSet().length, 20);
    });

    test('조건·즐겨찾기를 바꾸면 받은 목록과 cursor 를 버리고 처음부터', () async {
      final api = FakeApi(courses: [for (var i = 1; i <= 25; i++) course(id: i)]);
      final c = CoursesController(api: api);
      await c.reload();
      await c.more();
      await c.search('새별');
      expect(api.calls.last['cursor'], isNull);
      expect(c.items.length, 10);
      await c.more();
      expect(api.calls.last, containsPair('q', '새별'));
      await c.setFav([25]);
      expect(api.calls.last['cursor'], isNull);
      expect(c.items.first.id, 25);
      expect(c.items.length, 10);
    });

    test('더 보기 실패: 받아 둔 목록·cursor 는 두고 안내, 다시 누르면 같은 자리부터', () async {
      final api = FakeApi(courses: [for (var i = 1; i <= 25; i++) course(id: i)]);
      final c = CoursesController(api: api);
      await c.reload();
      api.fail = true;
      await c.more();
      expect(c.items.length, 10);
      expect(c.moreError, contains('서버에 연결할 수 없어요'));
      expect(c.canMore, isTrue);
      api.fail = false;
      await c.more();
      expect(api.calls.last, containsPair('cursor', '10'));
      expect(c.items.length, 20);
      expect(c.moreError, isNull);
    });

    test('더 보기: 10개씩, 조건을 바꾸면 처음 10개로', () async {
      final api = FakeApi(courses: [for (var i = 1; i <= 25; i++) course(id: i)]);
      final c = CoursesController(api: api);
      await c.start();
      await c.more();
      expect(c.items.length, 20);
      await c.setBand('3-5');
      expect(c.size, 10);
      expect(api.calls.last, containsPair('band', '3-5'));
      await c.setDifficulty('보통');
      await c.setDifficulty('보통'); // 다시 누르면 해제
      expect(c.difficulty, '');
      await c.search('  새별 ');
      expect(api.calls.last, containsPair('q', '새별'));
    });

    test('지도 다시 맞추기 신호: 조건을 바꿀 때만 (더 보기·고르기는 확대 정도 유지)', () async {
      final api = FakeApi(courses: [for (var i = 1; i <= 25; i++) course(id: i)]);
      final c = CoursesController(api: api);
      await c.start();
      final start = c.mapFitVersion;
      await c.more();
      await c.pick(c.items[2]);
      expect(c.mapFitVersion, start);
      await c.setBand('10-');
      expect(c.mapFitVersion, start + 1);
      await c.setDifficulty('어려움');
      expect(c.mapFitVersion, start + 2);
      await c.pick(c.items[0]);
      await c.unpick(); // 원래 목록으로: 고른 코스에 맞췄던 지도를 목록 전체에 다시 맞춤
      expect(c.mapFitVersion, start + 3);
    });

    test('지도에서 고르기: 고른 코스 맨 위 + 그 출발점 기준 가까운 코스, 원래 목록으로', () async {
      final picked = course(id: 99, name: '고른 코스', lat: 33.25, lng: 126.56);
      final api = FakeApi(courses: [for (var i = 1; i <= 15; i++) course(id: i)]..insert(3, picked));
      final c = CoursesController(api: api);
      await c.start();
      await c.pick(picked);
      expect(c.items.first.id, 99);
      expect(c.items.length, 10); // 고른 코스 포함 10개 (자기 자신은 한 번만)
      expect(c.items.where((x) => x.id == 99).length, 1);
      expect(api.calls.last, containsPair('lat', 33.25));
      expect(api.calls.last, containsPair('size', 10));
      expect(c.canMore, isFalse);
      await c.unpick();
      expect(c.picked, isNull);
      expect(c.items.length, 10);
    });

    test('서버가 꺼져 있으면 오류 글 (앱이 죽지 않음)', () async {
      final c = CoursesController(api: FakeApi(fail: true));
      await c.start();
      expect(c.items, isEmpty);
      expect(c.error, contains('서버에 연결할 수 없어요'));
      expect(c.loading, isFalse);
    });
  });

  group('CourseDetailController', () {
    test('코스 + 같은 오름의 다른 코스(자기 자신 빼고), 그래프에서 가리킨 거리', () async {
      final api = FakeApi(courses: [course(id: 1), course(id: 2), course(id: 3)]);
      final c = CourseDetailController(api: api, courseId: 1);
      await c.load();
      expect(c.course!.path.length, 4);
      expect(c.others.map((o) => o.id), [2, 3]);
      expect(api.calls.last, containsPair('oreumId', 11));
      c.hover(1500);
      expect(c.hoverM, 1500);
      c.hover(null);
      expect(c.hoverM, isNull);
    });

    test('없는 코스는 notFound, 서버가 꺼지면 오류', () async {
      final missing = CourseDetailController(api: FakeApi(), courseId: 404);
      await missing.load();
      expect(missing.notFound, isTrue);
      final down = CourseDetailController(api: FakeApi(fail: true), courseId: 1);
      await down.load();
      expect(down.error, isNotNull);
      expect(down.notFound, isFalse);
    });
  });
}
