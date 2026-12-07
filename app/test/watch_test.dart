// 워치 기록(Health Connect) — 계산 · 컨트롤러 상태 · 칸 화면을 휴대폰 없이 확인합니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/brand.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/watch_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/watch.dart';
import 'package:jeju_hanbakwi/watch_reader.dart';
import 'package:jeju_hanbakwi/widgets/watch_runs.dart';

import 'support.dart';

/// 가짜 Health Connect: 상태 · 권한 · 기록을 정해 두고, 무엇이 불렸는지 기록함
class FakeReader implements WatchReader {
  FakeReader({this.avail = WatchAvailability.ready, this.access = false, this.grant = true, this.runs = const [], this.fail = false});
  WatchAvailability avail;
  bool access; // 이미 허용했나
  bool grant; // 권한 창에서 허용할까
  List<WatchRun> runs;
  bool fail;
  int requests = 0, installs = 0;

  @override
  Future<WatchAvailability> availability() async => avail;
  @override
  Future<bool> hasAccess() async => access;
  @override
  Future<bool> requestAccess() async {
    requests++;
    access = grant;
    return grant;
  }

  @override
  Future<void> install() async => installs++;
  @override
  Future<List<WatchRun>> recentRuns() async {
    if (fail) throw Exception('Health Connect 오류');
    return runs;
  }
}

// support.dart 의 코스 모양(새별오름 둘레, 출발 33.36, 126.35)을 그대로 따라 돈 경로
const double lat0 = 33.36, lng0 = 126.35;
final List<Pt> loopRoute = [
  [lng0, lat0],
  [lng0 + 0.005, lat0],
  [lng0 + 0.01, lat0],
  [lng0 + 0.01, lat0 + 0.005],
  [lng0 + 0.01, lat0 + 0.01],
  [lng0 + 0.005, lat0 + 0.005],
  [lng0, lat0],
];

WatchRun run({String id = 'a', double? distanceM = 5000, List<Pt>? route, List<num> hr = const [140, 150, 160], int minutes = 30}) {
  final start = DateTime(2026, 12, 7, 6, 30);
  return WatchRun(
    id: id,
    start: start,
    end: start.add(Duration(minutes: minutes)),
    distanceM: distanceM,
    heartRates: hr,
    route: route ?? loopRoute,
    source: 'com.sec.android.app.shealth',
    device: 'SM-R930',
  );
}

void main() {
  group('계산', () {
    test('거리: 앱이 적은 거리, 없으면 경로 길이', () {
      expect(runDistanceM(run(distanceM: 5000)), 5000);
      final byRoute = runDistanceM(run(distanceM: null));
      expect(byRoute, closeTo(routeLengthM(loopRoute), 0.01));
      expect(byRoute, greaterThan(3000)); // 둘레 약 3.5km
      expect(runDistanceM(run(distanceM: null, route: const [])), 0);
    });

    test('평균 페이스: 5km 30분 = 1km 360초, 50m 미만이면 null', () {
      expect(runPace(run(distanceM: 5000, minutes: 30)), closeTo(360, 0.01));
      expect(runPace(run(distanceM: null, route: const [])), isNull);
    });

    test('평균 심박: 말이 안 되는 값은 빼고 반올림', () {
      expect(averageBpm([140, 151, 0, 300]), 146); // (140+151)/2 = 145.5 → 146
      expect(averageBpm([]), isNull);
      expect(averageBpm([0, -1]), isNull);
    });

    test('코스와 겹침: 한 바퀴 돌면 완주, 반만 돌거나 거리가 모자라면 아님', () {
      final c = course(); // 4820m 코스
      expect(runCoversCourse(loopRoute, c.shape, c.distanceM, runM: 5000), isTrue);
      expect(runCoversCourse(loopRoute.sublist(0, 3), c.shape, c.distanceM, runM: 5000), isFalse); // 첫 변만
      expect(runCoversCourse(loopRoute, c.shape, c.distanceM, runM: 2000), isFalse); // 거리 90% 못 미침
      expect(runCoversCourse(const [], c.shape, c.distanceM), isFalse);
      // 멀리 떨어진 다른 코스와는 안 겹침
      final far = course(id: 2, lat: 33.25, lng: 126.56);
      expect(coveredCourses(run(), [c, far]), [1]);
    });

    test('날짜 · 기록한 곳 글자', () {
      expect(formatRunDate(DateTime(2026, 12, 7, 6, 5)), '12월 7일 (월) 06:05');
      expect(sourceLabel(run()), '삼성 헬스 · SM-R930');
      final t = DateTime(2026, 12, 7);
      expect(sourceLabel(WatchRun(id: 'x', start: t, end: t, source: 'com.example')), 'com.example');
    });
  });

  group('컨트롤러', () {
    late CourseMarksController marks;
    setUp(() => marks = CourseMarksController(store: MemoryCourseMarksStore()));

    WatchController make(FakeReader r, {FakeApi? api}) => WatchController(reader: r, api: api ?? FakeApi(courses: [course()]), marks: marks);

    test('Health Connect 없음 · 업데이트 필요', () async {
      final a = make(FakeReader(avail: WatchAvailability.unavailable));
      await a.load();
      expect(a.state, WatchState.unavailable);
      final b = make(FakeReader(avail: WatchAvailability.needsUpdate));
      await b.load();
      expect(b.state, WatchState.needsUpdate);
    });

    test('처음엔 권한 창을 띄우지 않고 설명 상태, 허용하면 기록을 읽고 겹친 코스를 ✓ 완주로', () async {
      final r = FakeReader(runs: [run()]);
      final c = make(r);
      await c.load();
      expect(c.state, WatchState.needsAccess);
      expect(r.requests, 0);
      await c.connect();
      expect(c.state, WatchState.ready);
      expect(c.runs, hasLength(1));
      expect(c.matched['a']!.map((x) => x.id), [1]);
      expect(marks.isRan(1), isTrue);
    });

    test('권한 거부 · 읽기 오류 · 기록 없음', () async {
      final denied = make(FakeReader(grant: false));
      await denied.connect();
      expect(denied.state, WatchState.denied);

      final broken = make(FakeReader(access: true, fail: true));
      await broken.load();
      expect(broken.state, WatchState.error);

      final empty = make(FakeReader(access: true));
      await empty.load();
      expect(empty.state, WatchState.ready);
      expect(empty.runs, isEmpty);
    });

    test('앱으로 돌아오면 다시 확인: 설정에서 허용하고 왔으면 읽고, 이미 읽었으면 그대로', () async {
      final r = FakeReader(grant: false, runs: [run()]);
      final c = make(r);
      await c.connect();
      expect(c.state, WatchState.denied);
      r.access = true; // Health Connect 설정에서 허용하고 돌아옴
      await c.recheck();
      expect(c.state, WatchState.ready);
      expect(c.runs, hasLength(1));
      r.runs = [];
      await c.recheck(); // 읽은 뒤에는 돌아올 때마다 다시 읽지 않음
      expect(c.runs, hasLength(1));
    });

    test('서버가 꺼져 있어도 기록 목록은 보이고 완주 표시만 건너뜀', () async {
      final c = make(FakeReader(access: true, runs: [run()]), api: FakeApi(fail: true));
      await c.load();
      expect(c.state, WatchState.ready);
      expect(c.runs, hasLength(1));
      expect(c.matched, isEmpty);
      expect(marks.isRan(1), isFalse);
    });
  });

  group('워치 기록 칸', () {
    Future<WatchController> show(WidgetTester tester, FakeReader r) async {
      final c = WatchController(reader: r, api: FakeApi(courses: [course()]), marks: CourseMarksController(store: MemoryCourseMarksStore()));
      await c.load();
      await tester.pumpWidget(MaterialApp(home: Scaffold(body: SingleChildScrollView(child: WatchRuns(controller: c, onOpen: (_) {})))));
      await tester.pump();
      return c;
    }

    testWidgets('권한 설명과 가져오기 버튼 → 누르면 권한 창', (tester) async {
      final r = FakeReader(runs: [run()]);
      await show(tester, r);
      expect(find.textContaining('최근 30일 달리기'), findsOneWidget);
      await tester.tap(find.text(WatchText.connect));
      await tester.pump();
      expect(r.requests, 1);
      expect(find.text('5.00km'), findsOneWidget);
      expect(find.text('30:00'), findsOneWidget);
      expect(find.text('150 bpm'), findsOneWidget);
      expect(find.text('삼성 헬스 · SM-R930'), findsOneWidget);
      expect(find.textContaining('✓ 완주로 표시했어요'), findsOneWidget);
    });

    testWidgets('설치 필요 · 권한 거부 · 기록 없음 · 못 씀', (tester) async {
      final r = FakeReader(avail: WatchAvailability.needsUpdate);
      await show(tester, r);
      await tester.tap(find.text(WatchText.install));
      expect(r.installs, 1);

      await show(tester, FakeReader(grant: false)).then((c) => c.connect());
      await tester.pump();
      expect(find.text(WatchText.retryAccess), findsOneWidget);

      await show(tester, FakeReader(access: true));
      expect(find.text(WatchText.empty), findsOneWidget);

      await show(tester, FakeReader(avail: WatchAvailability.unavailable));
      expect(find.text(WatchText.unavailable), findsOneWidget);
    });
  });
}
