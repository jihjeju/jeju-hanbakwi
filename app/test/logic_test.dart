import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/format.dart';
import 'package:jeju_hanbakwi/hangul.dart';
import 'package:jeju_hanbakwi/models/course.dart';
import 'package:jeju_hanbakwi/route.dart';

import 'support.dart';

/// 계산(순수 함수) — 웹 web/src/lib/*.test.ts 와 같은 기대값입니다(웹과 앱이 같은 결과를 내야 함).
void main() {
  test('appendNew: 더 보기 묶음을 붙이되 같은 번호는 한 번만', () {
    expect(appendNew([1, 2], [3, 4], (x) => x), [1, 2, 3, 4]);
    expect(appendNew([1, 2], [2, 3, 3], (x) => x), [1, 2, 3]);
    expect(appendNew(<int>[], [5], (x) => x), [5]);
  });

  test('CourseList: next_cursor 를 글자 그대로, 없으면(옛 서버) null', () {
    final page = CourseList.fromJson({'items': [], 'total': 0, 'source': '', 'next_cursor': '20'});
    expect(page.nextCursor, '20');
    expect(CourseList.fromJson({'items': [], 'total': 0}).nextCursor, isNull);
  });

  group('글자 만들기 (format.dart)', () {
    test('거리 · 시간 · 출발점까지', () {
      expect(formatDistance(950), '950m');
      expect(formatDistance(4820), '4.8km');
      expect(formatDistance(12400), '12km');
      expect(formatMinutes(36), '36분');
      expect(formatMinutes(95), '1시간 35분');
      expect(formatMinutes(120), '2시간');
      expect(formatAway(1830), '제주시청에서 1.8km');
      expect(formatAway(null), '');
    });
    test('난이도 색 · 검색어 다듬기 · 길 안내 주소', () {
      expect(difficultyTone('쉬움'), Tone.easy);
      expect(difficultyTone('보통'), Tone.normal);
      expect(difficultyTone('어려움'), Tone.hard);
      expect(cleanSearch('  새별 '), '새별');
      expect(cleanSearch('가' * 40).length, 30);
      expect(directionsUrl('새별오름', 33.36, 126.35), 'https://map.kakao.com/link/to/${Uri.encodeComponent('새별오름 출발점')},33.36,126.35');
    });
  });

  test('카드·지도 번호: 고유 번호, 없으면 목록 순서 (웹 courseNo 와 같음)', () {
    expect(courseNumber(21, 0), 21);
    expect(courseNumber(0, 4), 5);
  });

  group('한글 검색 (hangul.dart)', () {
    test('초성 · 같은 글자 · 쓰는 중인 글자', () {
      expect(chosung('새별오름'), 'ㅅㅂㅇㄹ');
      expect(findMatch('새별오름', 'ㅅㅂ'), (0, 2));
      expect(findMatch('아끈다랑쉬', '다랑'), (2, 4));
      expect(findMatch('새별오름', '새벼'), (0, 2));
      expect(findMatch('새별오름', '벼오'), isNull);
      expect(findMatch('새별오름', '  '), isNull);
    });
    test('추천: 앞에서 맞는 이름 먼저, limit 개, 같은 이름 한 번', () {
      const names = ['아끈다랑쉬', '다랑쉬오름', '새별오름', '다래오름', '다랑쉬오름'];
      expect(suggest(names, '다랑').map((s) => s.name), ['다랑쉬오름', '아끈다랑쉬']);
      expect(suggest(names, 'ㄷㄹ').map((s) => s.name), ['다래오름', '다랑쉬오름', '아끈다랑쉬']);
      expect(suggest(names, '오름', limit: 2).length, 2);
      expect(splitByMatch('아끈다랑쉬', (2, 4)), ('아끈', '다랑', '쉬'));
    });
  });

  group('길 계산 (route.dart)', () {
    final north = <Pt>[
      [126.5, 33.4],
      [126.5, 33.41],
      [126.5, 33.42],
    ];

    test('걸은 거리 · d 미터 지점', () {
      final cum = cumulative(north);
      expect(cum.last, inInclusiveRange(2220, 2230));
      expect(pointAt(north, cum.last / 2, cum)[1], closeTo(33.41, 1e-4));
      expect(pointAt(north, -5), north.first);
      expect(pointAt(north, 99999), north.last);
    });

    test('경사 · 높이 · 경사 색', () {
      final profile = <Pt>[
        [0, 100],
        [100, 103],
        [200, 111],
        [300, 99],
      ];
      expect(gradeAt(profile, 50), closeTo(3, 1e-9));
      expect(gradeAt(profile, 250), closeTo(-12, 1e-9));
      expect(elevationAt(profile, 50), closeTo(101.5, 1e-9));
      expect(gradeTone(3), Tone.easy);
      expect(gradeTone(-7), Tone.normal);
      expect(gradeTone(10), Tone.hard);
    });

    test('경사 색 구간: 같은 색 이웃은 합침', () {
      final total = cumulative(north).last;
      final profile = <Pt>[
        [0, 0],
        [500, 5],
        [1000, 10],
        [1500, 110],
        [total, 112],
      ];
      final segs = gradeSegments(north, profile);
      expect(segs.map((s) => s.tone), [Tone.easy, Tone.hard, Tone.easy]);
      expect(segs.first.coords.first, north.first);
    });

    test('1km 표지 · 진행 방향 화살표 · 되돌아오는 길은 반대 방향', () {
      expect(kmMarks(north).map((m) => m.km), [1, 2]);
      final arrows = arrowMarks(north);
      expect(arrows.length, 4);
      for (final a in arrows) {
        expect(a.deg, closeTo(0, 0.5));
      }
      expect(bearing([126.5, 33.4], [126.51, 33.4]), closeTo(90, 0.5));
      final back = arrowMarks([north[0], north[1], north[0]]);
      expect(back.first.deg, closeTo(0, 0.5));
      expect(back.last.deg, closeTo(180, 0.5));
    });

    test('화살표끼리·1km 표지와 겹치지 않음 (같은 길을 되돌아와도) — 웹과 같은 결과', () {
      final outAndBack = [north[0], north[1], north[0]];
      final arrows = arrowMarks(outAndBack);
      final marks = [outAndBack.first, for (final m in kmMarks(outAndBack)) m.at];
      for (var i = 0; i < arrows.length; i++) {
        for (final b in arrows.skip(i + 1)) {
          expect(distanceM(arrows[i].at, b.at), greaterThanOrEqualTo(arrowGapM));
        }
        for (final m in marks) {
          expect(distanceM(arrows[i].at, m), greaterThanOrEqualTo(arrowMarkGapM));
        }
      }
      expect(arrows.last.deg, closeTo(180, 0.5)); // 돌아오는 쪽 화살표도 남음
    });

    test('화면 간격: 확대가 작을수록 간격이 넓어짐, 코스를 지도에 맞춘 축척 — 웹과 같은 값', () {
      final near = arrowGaps(metersPerPixel(33.4, 15)), far = arrowGaps(metersPerPixel(33.4, 13));
      expect(far.arrowM, closeTo(near.arrowM * 4, 1e-6));
      expect(metersPerPixel(0, 0), closeTo(156543.03, 0.1));
      // 북쪽 2.2km 길을 높이 320px 지도(가장자리 24)에 맞추면 1px ≈ 2224 / 272 m
      expect(fitMetersPerPixel(north, 400, 320), closeTo(2224 / 272, 0.2));
      final wide = arrowMarks([north[0], north[1], north[0]], gaps: far);
      for (var i = 0; i < wide.length; i++) {
        for (final b in wide.skip(i + 1)) {
          expect(distanceM(wide[i].at, b.at), greaterThanOrEqualTo(far.arrowM));
        }
      }
    });

    test('화살표 색은 그 자리 경사 색 (높이 자료가 없으면 완만) — 웹과 같은 결과', () {
      // 0~1000m 평지, 1000~2000m 에서 150m 오름(15%)
      final profile = <Pt>[
        [0, 10],
        [1000, 10],
        [2000, 160],
      ];
      final arrows = arrowMarks(north, profile: profile);
      expect(arrows.first.tone, Tone.easy); // 250m
      expect(arrows.last.tone, Tone.hard); // 1750m
      expect(arrowMarks(north).every((a) => a.tone == Tone.easy), isTrue);
    });

    test('코스 모양 그림: 출발 왼쪽 아래 · 오름은 칸 안', () {
      final rect = <Pt>[
        [126.5, 33.4],
        [126.52, 33.4],
        [126.52, 33.405],
        [126.5, 33.405],
        [126.5, 33.4],
      ];
      final g = shapeDrawing(rect, pad: 10, oreums: const [ViaOreum(name: '북쪽오름', lat: 33.43, lng: 126.51)])!;
      expect(g.line[1].$1, greaterThan(g.line[0].$1)); // 동쪽 → 오른쪽
      expect(g.line[2].$2, lessThan(g.line[1].$2)); // 북쪽 → 위
      expect(g.oreums.single.y, inInclusiveRange(10, 20)); // 가장 북쪽 → 맨 위
      expect(shapeDrawing(const [], oreums: const []), isNull);
    });
  });

  group('자료 모양 (models/course.dart)', () {
    test('목록·상세 JSON 을 읽음', () {
      final s = CourseSummary.fromJson(courseJson(away: 1830, imageUrl: 'https://upload.wikimedia.org/a.jpg'));
      expect(s.name, '새별오름 둘레 코스');
      expect(s.awayM, 1830);
      expect(s.viaOreums.single.name, '새별오름');
      expect(s.shape.length, 4);
      expect(s.oreumName, '새별오름');
      final d = Course.fromJson(courseJson(withPath: true));
      expect(d.path.length, 4);
      expect(d.profile.last, [4400, 100]);
    });
  });

  test('eulReul: 받침이 있으면 을, 없으면 를, 한글이 아니면 을(를)', () {
    expect(eulReul('오등봉 둘레 코스'), '를');
    expect(eulReul('사라봉 둘레길'), '을');
    expect(eulReul('코스 A'), '을(를)');
  });
}
