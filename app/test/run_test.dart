// Flutter 3.47+ 는 material.dart 사용 중단을 알립니다. 지도(flutter_map)가 아직 이것을 써서 함께 둡니다.
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/app_scope.dart';
import 'package:jeju_hanbakwi/auth/auth_service.dart';
import 'package:jeju_hanbakwi/controllers/course_marks_controller.dart';
import 'package:jeju_hanbakwi/controllers/profile_controller.dart';
import 'package:jeju_hanbakwi/controllers/run_controller.dart';
import 'package:jeju_hanbakwi/course_marks.dart';
import 'package:jeju_hanbakwi/locate.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/profile.dart';
import 'package:jeju_hanbakwi/run.dart';
import 'package:jeju_hanbakwi/run_device.dart';
import 'package:jeju_hanbakwi/screens/course_detail_screen.dart';
import 'package:jeju_hanbakwi/screens/run_screen.dart';
import 'package:jeju_hanbakwi/search_history.dart';
import 'package:jeju_hanbakwi/theme.dart';
import 'package:jeju_hanbakwi/widgets/nav_run_map.dart';
import 'package:jeju_hanbakwi/widgets/run_map.dart';

import 'support.dart';

/// 음성·진동을 기록만 하는 가짜 휴대폰
class FakeDevice implements RunDevice {
  final said = <String>[];
  int vibrations = 0;

  @override
  Future<void> speak(String text) async => said.add(text);
  @override
  Future<void> vibrate() async => vibrations++;
}

const lng0 = 126.35, lat0 = 33.36;
const step = 0.0005; // 위도 0.0005도 ≈ 55.6m

/// 테스트 코스(support.dart): 출발점에서 북쪽으로 약 2.2km 갔다가 그대로 돌아오는 길, 거리 4820m
Course testCourse() => Course.fromJson(courseJson(id: 7, withPath: true));

void main() {
  group('달리기 계산', () {
    test('점과 선분 거리: 선분 옆 · 선분 끝 밖 · 길 위', () {
      final a = <double>[lng0, lat0], b = <double>[lng0, lat0 + 0.01];
      // 동쪽으로 경도 0.001도 ≈ 93m (위도 33.36)
      expect(distanceToSegmentM([lng0 + 0.001, lat0 + 0.005], a, b), closeTo(93, 1.5));
      // 선분 끝(b)보다 북쪽 → b 까지 거리 (위도 0.001도 ≈ 111m)
      expect(distanceToSegmentM([lng0, lat0 + 0.011], a, b), closeTo(111, 1.5));
      expect(distanceToSegmentM([lng0, lat0 + 0.003], a, b), closeTo(0, 0.01));
      expect(distanceToPathM([lng0 + 0.001, lat0 + 0.015], testCourse().path), closeTo(93, 1.5));
      expect(distanceToPathM([lng0, lat0], const []), double.infinity);
    });

    test('GPS 잡음 거르기: 제자리 흔들림·튄 값은 버림', () {
      final t = DateTime(2026, 12, 3, 7);
      final last = (at: <double>[lng0, lat0], time: t);
      expect(classifyStep(last, (at: <double>[lng0, lat0 + 0.00002], time: t.add(const Duration(seconds: 1)))), 'skip'); // 2m
      expect(classifyStep(last, (at: <double>[lng0, lat0 + step], time: t.add(const Duration(seconds: 10)))), 'add'); // 초속 5.6m
      expect(classifyStep(last, (at: <double>[lng0, lat0 + 0.005], time: t.add(const Duration(seconds: 2)))), 'jump'); // 556m/2초
    });

    test('km 지난 때 · 페이스 · 완주 판정', () {
      expect(kmCrossed(990, 1010), [1]);
      expect(kmCrossed(990, 2010), [1, 2]);
      expect(kmCrossed(1000, 1500), isEmpty);
      expect(kmCrossed(0, 999), isEmpty);

      expect(averagePace(1000, const Duration(minutes: 6, seconds: 20)), 380);
      expect(averagePace(30, const Duration(seconds: 10)), isNull); // 너무 짧음
      final splits = [for (var i = 0; i <= 10; i++) (m: i * 50.0, t: Duration(seconds: i * 15))]; // 50m 마다 15초 → 1km 300초
      expect(currentPace(splits), closeTo(300, 0.01));
      expect(currentPace(splits.take(1).toList()), isNull);

      expect(isCourseFinished(lapRatio: 0.95, runM: 4400, courseM: 4820), isTrue); // 코스 길 95% · 거리 91%
      expect(isCourseFinished(lapRatio: 0.85, runM: 4800, courseM: 4820), isFalse); // 코스 길을 덜 돎
      expect(isCourseFinished(lapRatio: 1, runM: 2400, courseM: 4820), isFalse); // 갔다 되돌아오는 길의 가는 길만
      expect(isCourseFinished(lapRatio: 1, runM: 4800, courseM: 0), isFalse);
    });

    test('한 바퀴 진행: 코스 길을 20m 점으로 나눠 지난 비율 — 어디서 시작해도, 어느 방향이어도', () {
      final path = testCourse().path; // 북쪽 2.2km 갔다가 그대로 돌아옴
      expect(lapPoints(path).length, closeTo(4448 / lapStepM, 5));
      final lap = LapProgress(path);
      expect(lap.ratio, 0);
      lap.pass([lng0 + 0.01, lat0 + step * 20]); // 코스에서 930m 옆: 안 셈
      expect(lap.ratio, 0);
      for (var i = 20; i <= 40; i++) {
        lap.pass([lng0, lat0 + step * i]); // 가운데에서 북쪽 끝까지 (가는 길·오는 길이 겹쳐 둘 다 지남)
      }
      expect(lap.ratio, closeTo(0.5, 0.03));
      for (var i = 19; i >= 0; i--) {
        lap.pass([lng0, lat0 + step * i]); // 남쪽 끝(출발점)까지 마저
      }
      expect(lap.ratio, closeTo(1, 0.001));
    });

    test('화면·음성 글', () {
      expect(formatClock(const Duration(minutes: 6, seconds: 5)), '6:05');
      expect(formatClock(const Duration(hours: 1, minutes: 2, seconds: 3)), '1:02:03');
      expect(formatRunPace(380), "6'20\"");
      expect(formatRunPace(null), "-'--\"");
      expect(formatRunKm(1234), '1.23km');
      expect(kmAnnouncement(1, const Duration(minutes: 6, seconds: 20), 380), '1킬로미터, 6분 20초, 평균 페이스 6분 20초');
      expect(kmAnnouncement(10, const Duration(hours: 1, minutes: 5), 390), '10킬로미터, 1시간 5분, 평균 페이스 6분 30초');
    });

    test('벗어남 알림: 연속 3번 벗어나야 켜지고, 연속 2번 돌아와야 꺼짐', () {
      final w = OffCourseWatch();
      expect(w.update(80), isFalse);
      expect(w.update(10), isFalse); // 한 번 튄 값 → 셈이 처음부터
      expect(w.update(80), isFalse);
      expect(w.update(80), isFalse);
      expect(w.update(80), isTrue);
      expect(w.off, isTrue);
      expect(w.update(90), isFalse); // 이미 켜짐
      expect(w.update(20), isFalse);
      expect(w.update(20), isTrue);
      expect(w.off, isFalse);
    });
  });

  group('달리기 컨트롤러 (가짜 위치 흐름)', () {
    late StreamController<Fix> gps;
    late FakeDevice device;
    late DateTime clock;
    late List<int> completedIds;
    late RunController c;

    setUp(() {
      gps = StreamController<Fix>();
      device = FakeDevice();
      clock = DateTime(2026, 12, 3, 7);
      completedIds = [];
      c = RunController(course: testCourse(), track: () => gps.stream, device: device, onCompleted: completedIds.add, now: () => clock);
    });
    tearDown(() => c.dispose());

    /// 10초 뒤 이 자리에 있음
    Future<void> moveTo(double lng, double lat) async {
      clock = clock.add(const Duration(seconds: 10));
      gps.add((at: <double>[lng, lat], time: clock));
      await Future<void>.delayed(Duration.zero);
    }

    test('출발점에서 북쪽 끝까지 갔다가 돌아오면: 1km 마다 음성, 끝내면 완주', () async {
      c.startRun();
      expect(c.phase, RunPhase.starting);
      await moveTo(lng0, lat0);
      expect(c.phase, RunPhase.running);
      for (var i = 1; i <= 40; i++) {
        await moveTo(lng0, lat0 + step * i);
      }
      for (var i = 39; i >= 0; i--) {
        await moveTo(lng0, lat0 + step * i);
      }
      expect(c.distance, closeTo(4448, 10));
      final kms = device.said.where((s) => s.contains('킬로미터')).toList();
      expect(kms.length, 4);
      // 1km 는 18번째 위치(1000.8m) = 출발 후 180초, 평균 페이스 1km 179.9초 → 3분
      expect(kms.first, '1킬로미터, 3분, 평균 페이스 3분');
      expect(c.offCourse, isFalse);
      expect(c.elapsed, const Duration(seconds: 800));

      c.finish();
      expect(c.phase, RunPhase.finished);
      expect(c.completed, isTrue);
      expect(completedIds, [7]);
    });

    test('코스에서 연속으로 벗어나면 진동·음성, 돌아오면 닫힘. 덜 달리고 끝내면 완주 아님', () async {
      c.startRun();
      await moveTo(lng0, lat0);
      await moveTo(lng0, lat0 + step);
      await moveTo(lng0 + 0.001, lat0 + step); // 93m 옆 (1번)
      await moveTo(lng0 + 0.001, lat0 + step * 2); // 2번
      expect(c.offCourse, isFalse);
      await moveTo(lng0 + 0.001, lat0 + step * 3); // 3번 → 알림
      expect(c.offCourse, isTrue);
      expect(device.vibrations, 1);
      expect(device.said, contains('코스를 벗어났어요'));
      await moveTo(lng0, lat0 + step * 4);
      expect(c.offCourse, isTrue); // 한 번으로는 안 닫힘
      await moveTo(lng0, lat0 + step * 5);
      expect(c.offCourse, isFalse);
      expect(device.said, contains('코스로 돌아왔어요'));

      c.finish();
      expect(c.completed, isFalse);
      expect(completedIds, isEmpty);
    });

    test('일시정지 동안 움직인 거리·시간은 넣지 않음, 음성을 끄면 말하지 않음', () async {
      c.startRun();
      await moveTo(lng0, lat0);
      await moveTo(lng0, lat0 + step);
      final d = c.distance;
      c.pause();
      expect(c.phase, RunPhase.paused);
      await moveTo(lng0, lat0 + step * 5); // 쉬는 동안 222m 걸음
      expect(c.distance, d);
      expect(c.elapsed, const Duration(seconds: 10));
      c.resume();
      await moveTo(lng0, lat0 + step * 6);
      expect(c.distance, closeTo(d + 55.6, 1)); // 다시 시작한 자리부터만
      expect(c.segments.length, 2); // 선이 끊김
      expect(c.elapsed, const Duration(seconds: 20));

      c.toggleVoice();
      final before = device.said.length;
      c.pause();
      expect(device.said.length, before);
    });

    test('위치 권한을 거절하면 준비 상태로 돌아가고 이유를 보여 줌', () async {
      c.startRun();
      gps.addError(const LocateException('위치 권한을 허용해야 달린 거리를 잴 수 있어요.'));
      await Future<void>.delayed(Duration.zero);
      expect(c.phase, RunPhase.ready);
      expect(c.error, contains('위치 권한'));
    });

    test('달리는 중 GPS 가 꺼지면 알림을 띄우고, 다시 들어오면 지움', () async {
      c.startRun();
      await moveTo(lng0, lat0);
      gps.addError(const LocateException('휴대폰 위치(GPS)가 꺼졌어요.'));
      await Future<void>.delayed(Duration.zero);
      expect(c.phase, RunPhase.running);
      expect(c.gpsWarning, contains('GPS'));
      await moveTo(lng0, lat0 + step * 3); // 끊긴 동안 움직인 거리는 한 번에 더하지 않음
      expect(c.gpsWarning, isNull);
      expect(c.distance, 0);
    });

    test('코스 가운데에서 시작해 한 바퀴 돌고 그 자리에서 끝내도 완주 (출발점에 가지 않아도 됨)', () async {
      c.startRun();
      await moveTo(lng0, lat0 + step * 20); // 출발점에서 1.1km 북쪽, 코스 위
      expect(c.phase, RunPhase.running); // 바로 기록
      expect(c.toCourseM, isNull);
      for (var i = 21; i <= 40; i++) {
        await moveTo(lng0, lat0 + step * i); // 북쪽 끝까지
      }
      for (var i = 39; i >= 0; i--) {
        await moveTo(lng0, lat0 + step * i); // 출발점까지 내려옴
      }
      for (var i = 1; i <= 20; i++) {
        await moveTo(lng0, lat0 + step * i); // 시작한 자리로
      }
      expect(c.lapRatio, closeTo(1, 0.001));
      expect(c.distance, closeTo(4448, 10));
      c.finish();
      expect(c.completed, isTrue); // 끝낸 자리는 출발점에서 1.1km 지만 완주
      expect(completedIds, [7]);
    });

    test('코스에서 먼 곳에서 시작해도 바로 기록, 코스까지 거리를 알려 주고 코스에 들어서기 전엔 벗어남을 울리지 않음', () async {
      c.startRun();
      await moveTo(lng0, lat0 - step * 10); // 출발점 남쪽 556m
      expect(c.phase, RunPhase.running);
      expect(c.toCourseM, closeTo(556, 5));
      expect(device.said, contains('코스까지 557m 떨어져 있어요. 코스 어디서든 한 바퀴 돌면 완주예요'));
      for (var i = 9; i >= 1; i--) {
        await moveTo(lng0, lat0 - step * i); // 코스로 걸어감
      }
      expect(c.distance, closeTo(500, 3)); // 코스까지 가는 길도 달린 거리
      expect(c.offCourse, isFalse);
      expect(device.vibrations, 0);
      expect(c.lapRatio, 0); // 한 바퀴는 아직
      await moveTo(lng0, lat0); // 코스에 들어섬
      expect(c.joined, isTrue);
      expect(c.toCourseM, isNull);
      expect(c.lapRatio, greaterThan(0));
      c.finish();
      expect(c.completed, isFalse);
    });

    test('GPS 를 잡는 중에 취소하면 준비 상태로', () async {
      c.startRun();
      c.finish();
      expect(c.phase, RunPhase.ready);
      expect(completedIds, isEmpty);
    });

    test('내비 보기: 달리는 방향을 따라가고, 멈추면 마지막 방향 그대로', () async {
      c.startRun();
      await moveTo(lng0, lat0);
      expect(c.heading, isNull); // 아직 움직이지 않음
      for (var i = 1; i <= 3; i++) {
        await moveTo(lng0, lat0 + step * i);
      }
      expect(c.heading, closeTo(0, 0.5)); // 북쪽
      await moveTo(lng0 + 0.0006, lat0 + step * 3); // 동쪽으로 약 56m
      expect(c.heading, closeTo(90, 1));
      // 서서 GPS 만 몇 m 흔들림 → 방향 그대로
      await moveTo(lng0 + 0.00062, lat0 + step * 3);
      await moveTo(lng0 + 0.00059, lat0 + step * 3 + 0.00002);
      expect(c.heading, closeTo(90, 1));
    });

    test('코스 진행: 반환점을 밟으면 돌아오는 구간으로', () async {
      c.startRun();
      for (var i = 0; i <= 25; i++) {
        await moveTo(lng0, lat0 + step * i);
      }
      expect(c.pathIndex, 1);
      for (var i = 26; i <= 40; i++) {
        await moveTo(lng0, lat0 + step * i);
      }
      await moveTo(lng0, lat0 + step * 39);
      expect(c.pathIndex, 2);
    });

    test('나침반: 서 있으면 휴대폰 방향, 달리면 GPS 이동 방향, 다시 서면 휴대폰 방향', () async {
      final compass = StreamController<double>();
      final cc = RunController(course: testCourse(), track: () => gps.stream, device: device, compass: () => compass.stream, now: () => clock);
      addTearDown(cc.dispose);
      Future<void> point(double deg) async {
        for (var i = 0; i < 40; i++) {
          compass.add(deg);
        }
        await Future<void>.delayed(Duration.zero);
      }

      cc.startRun();
      gps.add((at: <double>[lng0, lat0], time: clock));
      await Future<void>.delayed(Duration.zero);
      await point(90); // 동쪽을 보고 서 있음
      expect(cc.heading, closeTo(90, 1));
      for (var i = 1; i <= 3; i++) {
        clock = clock.add(const Duration(seconds: 10));
        gps.add((at: <double>[lng0, lat0 + step * i], time: clock)); // 북쪽으로 초속 5.6m
        await Future<void>.delayed(Duration.zero);
      }
      await point(90); // 휴대폰은 여전히 동쪽(팔에 차고 흔들림)
      expect(cc.heading, closeTo(0, 1)); // 달리는 쪽
      clock = clock.add(const Duration(seconds: 6)); // 멈춰 섬: 새 위치가 오지 않음
      await point(200);
      expect(cc.heading, closeTo(200, 1));
      unawaited(compass.close());
    });

    test('보기 바꾸기: 처음엔 내비 보기, 누르면 평면 ↔ 내비', () {
      var told = 0;
      c.addListener(() => told++);
      expect(c.navView, isTrue);
      c.toggleView();
      expect(c.navView, isFalse);
      c.toggleView();
      expect(c.navView, isTrue);
      expect(told, 2);
    });
  });

  group('화면', () {
    Widget wrap(Widget home, CourseMarksController marks, {FakeApi? api}) => AppScope(
      api: api ?? FakeApi(courses: [course(id: 1)]),
      history: MemorySearchHistoryStore(),
      marks: marks,
      profile: ProfileController(store: MemoryProfileStore()),
      auth: AuthService.disabled(),
      child: MaterialApp(theme: buildTheme(), home: home),
    );

    testWidgets('코스 상세에 "달리기 시작" 버튼', (tester) async {
      tester.view.physicalSize = const Size(1800, 6500);
      tester.view.devicePixelRatio = 2.6;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(wrap(const CourseDetailScreen(courseId: 1), CourseMarksController(store: MemoryCourseMarksStore())));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.text('달리기 시작'), findsOneWidget);
    });

    testWidgets('달리기 화면: 시작 → 벗어남 알림 → 일시정지 → 끝내기 → 완주 요약과 ✓ 완주', (tester) async {
      final gps = StreamController<Fix>();
      final device = FakeDevice();
      final marks = CourseMarksController(store: MemoryCourseMarksStore());
      await tester.pumpWidget(wrap(RunScreen(course: testCourse(), track: () => gps.stream, device: device), marks));
      expect(find.text('GPS 를 잡는 중이에요...'), findsOneWidget);
      expect(find.textContaining('화면을 끄거나 앱을 내려도 계속 기록해요'), findsOneWidget);

      var t = DateTime.now();
      Future<void> at(double lng, double lat) async {
        t = t.add(const Duration(seconds: 10));
        gps.add((at: <double>[lng, lat], time: t));
        await tester.pump();
      }

      await at(lng0, lat0);
      expect(find.text('일시정지'), findsOneWidget);
      for (var i = 0; i < 3; i++) {
        await at(lng0 + 0.001, lat0 + step * i);
      }
      expect(find.text('코스를 벗어났어요'), findsOneWidget);
      await at(lng0, lat0 + step);
      await at(lng0, lat0);
      expect(find.text('코스를 벗어났어요'), findsNothing);

      await tester.tap(find.byTooltip('음성 안내 끄기'));
      await tester.pump();
      expect(find.byTooltip('음성 안내 켜기'), findsOneWidget);

      await tester.tap(find.text('일시정지'));
      await tester.pump();
      expect(find.text('다시 시작'), findsOneWidget);
      await tester.tap(find.text('끝내기'));
      await tester.pump();
      expect(find.text('달리기 기록'), findsOneWidget);
      expect(find.textContaining('이번엔 완주로 치지 않았어요'), findsOneWidget); // 거의 안 달림
      expect(marks.isRan(7), isFalse);
      unawaited(gps.close());
    });

    testWidgets('달리는 중 내비 보기 ↔ 평면 보기 단추 (일시정지 · 끝내기는 그대로)', (tester) async {
      final gps = StreamController<Fix>();
      final marks = CourseMarksController(store: MemoryCourseMarksStore());
      await tester.pumpWidget(wrap(RunScreen(course: testCourse(), track: () => gps.stream, device: FakeDevice()), marks));
      expect(find.byType(NavRunMap), findsNothing); // 위치를 잡기 전엔 평면
      gps.add((at: <double>[lng0, lat0], time: DateTime.now()));
      await tester.pump();
      expect(find.byType(NavRunMap), findsOneWidget);
      expect(find.text('일시정지'), findsOneWidget);
      expect(find.text('끝내기'), findsOneWidget);
      await tester.tap(find.text('평면 보기'));
      await tester.pump();
      expect(find.byType(NavRunMap), findsNothing);
      expect(find.byType(RunMap), findsOneWidget);
      await tester.tap(find.text('내비 보기'));
      await tester.pump();
      expect(find.byType(NavRunMap), findsOneWidget);
      unawaited(gps.close());
    });

    testWidgets('코스에서 멀면 바로 기록하며 "코스까지" 안내 · 출발점 길 안내, 코스에 들어서면 사라짐', (tester) async {
      final gps = StreamController<Fix>();
      final marks = CourseMarksController(store: MemoryCourseMarksStore());
      await tester.pumpWidget(wrap(RunScreen(course: testCourse(), track: () => gps.stream, device: FakeDevice()), marks));
      gps.add((at: <double>[lng0, lat0 - step * 10], time: DateTime.now()));
      await tester.pump();
      expect(find.text('일시정지'), findsOneWidget); // 이미 기록 중
      expect(find.textContaining('코스까지 557m'), findsOneWidget);
      expect(find.text('출발점 길 안내'), findsOneWidget);
      expect(find.text('한 바퀴 0%'), findsOneWidget);
      gps.add((at: <double>[lng0, lat0], time: DateTime.now().add(const Duration(minutes: 3))));
      await tester.pump();
      expect(find.textContaining('코스까지'), findsNothing);
      expect(find.text('출발점 길 안내'), findsNothing);
      unawaited(gps.close());
    });

    testWidgets('내비 보기: 지도를 끌면 따라가기를 멈추고 "내 위치" 단추, 10초 뒤 저절로 다시 따라감', (tester) async {
      final gps = StreamController<Fix>();
      final marks = CourseMarksController(store: MemoryCourseMarksStore());
      await tester.pumpWidget(wrap(RunScreen(course: testCourse(), track: () => gps.stream, device: FakeDevice()), marks));
      gps.add((at: <double>[lng0, lat0], time: DateTime.now()));
      await tester.pump();
      expect(find.byType(NavRunMap), findsOneWidget);
      expect(find.byTooltip('내 위치 따라가기'), findsNothing);
      await tester.drag(find.byType(NavRunMap), const Offset(0, 120));
      await tester.pump();
      expect(find.byTooltip('내 위치 따라가기'), findsOneWidget);
      await tester.tap(find.byTooltip('내 위치 따라가기'));
      await tester.pump();
      expect(find.byTooltip('내 위치 따라가기'), findsNothing);
      await tester.drag(find.byType(NavRunMap), const Offset(80, 0));
      await tester.pump();
      expect(find.byTooltip('내 위치 따라가기'), findsOneWidget);
      await tester.pump(const Duration(seconds: 11));
      expect(find.byTooltip('내 위치 따라가기'), findsNothing);
      unawaited(gps.close());
    });

    testWidgets('완주 조건을 채우고 끝내면 ✓ 완주가 찍힘', (tester) async {
      final gps = StreamController<Fix>();
      final marks = CourseMarksController(store: MemoryCourseMarksStore());
      await tester.pumpWidget(wrap(RunScreen(course: testCourse(), track: () => gps.stream, device: FakeDevice()), marks));
      var t = DateTime.now();
      for (final i in [for (var i = 0; i <= 40; i++) i, for (var i = 39; i >= 0; i--) i]) {
        t = t.add(const Duration(seconds: 10));
        gps.add((at: <double>[lng0, lat0 + step * i], time: t));
        await tester.pump();
      }
      await tester.tap(find.text('끝내기'));
      await tester.pump();
      expect(find.textContaining('완주했어요'), findsOneWidget);
      expect(marks.isRan(7), isTrue);
      unawaited(gps.close());
    });
  });
}
