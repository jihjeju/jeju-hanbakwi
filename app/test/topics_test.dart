import 'package:flutter_test/flutter_test.dart';
import 'package:jeju_hanbakwi/models/topic.dart';
import 'package:jeju_hanbakwi/topics.dart';

import 'support.dart';

void main() {
  final tour = CoastTour.fromJson(coastJson());

  group('filterCoast', () {
    test('조건이 없으면 거르지 않는다', () {
      expect(filterCoast(tour.items).length, 3);
    });

    test('구간 · 종류로 거르고, 둘을 함께 쓰면 둘 다 맞는 것만 남는다', () {
      expect(filterCoast(tour.items, section: 'north').map((e) => e.spot.title), ['함덕 해변', '김녕 포구']);
      expect(filterCoast(tour.items, kind: '해변').single.spot.title, '함덕 해변');
      expect(filterCoast(tour.items, section: 'east', kind: '해변'), isEmpty);
    });
  });

  group('stepIndex', () {
    test('앞뒤로 넘기고 끝에서 처음으로 돌아온다', () {
      expect(stepIndex(0, 1, 3), 1);
      expect(stepIndex(2, 1, 3), 0);
      expect(stepIndex(0, -1, 3), 2);
    });

    test('길이가 0 이면 0', () {
      expect(stepIndex(0, 1, 0), 0);
      expect(stepIndex(5, -1, 0), 0);
    });
  });

  group('quizResult', () {
    test('가장 많이 고른 테마', () {
      expect(quizResult(['바다', '오름', '오름']), '오름');
    });

    test('같으면 먼저 고른 것', () {
      expect(quizResult(['오름', '바다']), '오름');
      expect(quizResult(['바다', '오름', '오름', '바다']), '바다');
    });

    test('비어 있으면 null', () {
      expect(quizResult([]), isNull);
    });
  });

  group('모델 fromJson', () {
    test('CoastTour: Spot 값과 kind · section 을 함께 읽는다', () {
      expect(tour.sections.first.label, '북쪽 해안');
      expect(tour.kinds, contains('해변'));
      final first = tour.items.first;
      expect(first.spot.title, '함덕 해변');
      expect(first.spot.hasLocation, isTrue);
      expect(first.kind, '해변');
      expect(first.section, 'north');
    });

    test('GlobalGuide: picks 의 spot 은 null 일 수 있다', () {
      final g = GlobalGuide.fromJson(globalJson(lang: 'ja'));
      expect(g.lang, 'ja');
      expect(g.label('retry'), 'Start over');
      expect(g.label('없는키'), '');
      expect(g.themes['바다'], 'Sea');
      expect(g.picks[0].spot?.title, '우도');
      expect(g.picks[1].spot, isNull);
      expect(g.quiz.first.options.first.theme, '바다');
    });

    test('LocalGuide: 제철 여부 · 위경도(정수 허용)를 읽는다', () {
      final g = LocalGuide.fromJson(localJson());
      expect(g.month, 11);
      expect(g.products.first.inSeason, isTrue);
      expect(g.products.last.inSeason, isFalse);
      expect(g.drinks.single.pairing, ['옥돔구이', '빙떡']);
      expect(g.breweries.single.lng, 126.0);
    });

    test('Topic', () {
      final t = Topic.fromJson(topicsJson().first);
      expect((t.id, t.company, t.field), ('coast', '트윈쉽스', '관광'));
      expect(t.brief.rules.length, 2);
      expect(t.brief.notice, contains('학습용'));
    });

    test('CoastTour: story · manners · official 을 읽는다', () {
      expect(tour.story.words.first.word, '바당');
      expect(tour.manners.single, contains('해녀'));
      expect(tour.official.links.single.url, 'https://www.visitjeju.net');
    });

    test('GlobalGuide: wrong · maps_url 은 null 일 수 있다', () {
      final g = GlobalGuide.fromJson(globalJson());
      expect(g.picks[0].mapsUrl, isNotNull);
      expect(g.picks[1].mapsUrl, isNull);
      expect(g.picks[1].seogwipo, isTrue);
      expect(g.menu[0].wrong, 'Body Soup');
      expect(g.menu[1].wrong, isNull);
      expect(g.links.single.label, contains('Visit Jeju'));
    });

    test('LocalGuide: company · flowers 를 읽는다', () {
      final g = LocalGuide.fromJson(localJson());
      expect(g.company.lineup.single.items, ['동백꽃', '유채꽃', '메밀꽃']);
      expect(g.flowers.where((f) => f.inBloom).map((f) => f.id), ['buckwheat']);
    });

    test('monthsText', () {
      expect(monthsText([12, 1, 2, 3]), '12 · 1 · 2 · 3월');
      expect(monthsText([]), '');
    });
  });
}
