// 기업 주제 세 가지의 서버 응답 모양(docs/api.md 의 "기업 주제" 절)과 1:1 로 맞춥니다.

import 'spot.dart';

/// 기업이 과제 소개 영상에서 내건 조건(`GET /topics` 의 `brief`).
class TopicBrief {
  final String scope; // 범위
  final String target; // 대상
  final String format; // 형식
  final String story; // 이 샘플이 담은 제주 이야기
  final List<String> rules; // 만들 때 지킬 것
  final List<String> present; // 발표에서 보여 줄 것
  final String notice; // 학습용 표시 — 화면 맨 위에 늘 보여 줍니다.

  const TopicBrief({
    required this.scope,
    required this.target,
    required this.format,
    required this.story,
    required this.rules,
    required this.present,
    required this.notice,
  });

  factory TopicBrief.fromJson(Map<String, dynamic> json) => TopicBrief(
        scope: json['scope'] as String,
        target: json['target'] as String,
        format: json['format'] as String,
        story: json['story'] as String,
        rules: (json['rules'] as List).cast<String>(),
        present: (json['present'] as List).cast<String>(),
        notice: json['notice'] as String,
      );
}

/// 기업이 낸 주제 하나와, 그것을 푼 샘플 기능의 이름(`GET /topics`).
class Topic {
  final String id; // coast · global · local
  final String company;
  final String field;
  final String question;
  final String title;
  final String summary;
  final TopicBrief brief;

  const Topic({
    required this.id,
    required this.company,
    required this.field,
    required this.question,
    required this.title,
    required this.summary,
    required this.brief,
  });

  factory Topic.fromJson(Map<String, dynamic> json) => Topic(
        id: json['id'] as String,
        company: json['company'] as String,
        field: json['field'] as String,
        question: json['question'] as String,
        title: json['title'] as String,
        summary: json['summary'] as String,
        brief: TopicBrief.fromJson(json['brief'] as Map<String, dynamic>),
      );
}

/// 해안 구간 하나(북쪽 해안 · 동쪽 …)와 그 구간의 곳 수.
class CoastSection {
  final String id; // north · east · south · west
  final String label;
  final int count;

  const CoastSection({required this.id, required this.label, required this.count});

  factory CoastSection.fromJson(Map<String, dynamic> json) =>
      CoastSection(id: json['id'] as String, label: json['label'] as String, count: json['count'] as int);
}

/// 해안 한 바퀴의 한 곳. 관광지([Spot])에 종류와 구간이 붙은 모양입니다.
/// 서버는 Spot 의 값을 같은 단계에 펼쳐 주므로 [Spot.fromJson] 에 그대로 넘깁니다.
class CoastSpot {
  final Spot spot;
  final String kind; // 포구 · 항 / 해변 / 해안 명소
  final String section;

  const CoastSpot({required this.spot, required this.kind, required this.section});

  factory CoastSpot.fromJson(Map<String, dynamic> json) =>
      CoastSpot(spot: Spot.fromJson(json), kind: json['kind'] as String, section: json['section'] as String);
}

/// 해녀의 바다 낱말 하나와 그 뜻.
class CoastWord {
  final String word;
  final String meaning;

  const CoastWord({required this.word, required this.meaning});

  factory CoastWord.fromJson(Map<String, dynamic> json) =>
      CoastWord(word: json['word'] as String, meaning: json['meaning'] as String);
}

/// 해안에서 만나는 제주 이야기(해녀 · 제주어) 한 묶음.
class CoastStory {
  final String title;
  final String intro;
  final List<CoastWord> words;

  const CoastStory({required this.title, required this.intro, required this.words});

  factory CoastStory.fromJson(Map<String, dynamic> json) => CoastStory(
        title: json['title'] as String,
        intro: json['intro'] as String,
        words: [for (final e in json['words'] as List) CoastWord.fromJson(e as Map<String, dynamic>)],
      );
}

/// 공식 안내 링크 하나. [what] 은 그 사이트에서 무엇을 볼 수 있는지.
class OfficialLink {
  final String label;
  final String what;
  final String url;

  const OfficialLink({required this.label, required this.what, required this.url});

  factory OfficialLink.fromJson(Map<String, dynamic> json) =>
      OfficialLink(label: json['label'] as String, what: json['what'] as String, url: json['url'] as String);
}

/// 운항 시간 · 요금 · 개방 여부는 적지 않고 공식 링크로 보내는 안내.
class CoastOfficial {
  final String note;
  final List<OfficialLink> links;

  const CoastOfficial({required this.note, required this.links});

  factory CoastOfficial.fromJson(Map<String, dynamic> json) => CoastOfficial(
        note: json['note'] as String,
        links: [for (final e in json['links'] as List) OfficialLink.fromJson(e as Map<String, dynamic>)],
      );
}

/// 해안 한 바퀴(`GET /topics/coast`). items 는 북쪽에서 시작해 시계 방향입니다.
class CoastTour {
  final List<CoastSection> sections;
  final List<String> kinds;
  final List<CoastSpot> items;
  final CoastStory story;
  final List<String> manners; // 보기만 해 달라는 곳
  final CoastOfficial official;

  const CoastTour({
    required this.sections,
    required this.kinds,
    required this.items,
    required this.story,
    required this.manners,
    required this.official,
  });

  factory CoastTour.fromJson(Map<String, dynamic> json) => CoastTour(
        sections: [for (final e in json['sections'] as List) CoastSection.fromJson(e as Map<String, dynamic>)],
        kinds: (json['kinds'] as List).cast<String>(),
        items: [for (final e in json['items'] as List) CoastSpot.fromJson(e as Map<String, dynamic>)],
        story: CoastStory.fromJson(json['story'] as Map<String, dynamic>),
        manners: (json['manners'] as List).cast<String>(),
        official: CoastOfficial.fromJson(json['official'] as Map<String, dynamic>),
      );
}

/// 제목 + 본문 한 쌍(hero · reasons · tips 가 함께 씁니다).
class GuideText {
  final String title;
  final String body;

  const GuideText({required this.title, required this.body});

  factory GuideText.fromJson(Map<String, dynamic> json) =>
      GuideText(title: json['title'] as String, body: json['body'] as String);
}

class GuideLang {
  final String code;
  final String label;

  const GuideLang({required this.code, required this.label});

  factory GuideLang.fromJson(Map<String, dynamic> json) =>
      GuideLang(code: json['code'] as String, label: json['label'] as String);
}

class GuidePick {
  final String theme; // 우리말 테마 이름
  final String name;
  final String blurb;
  final Spot? spot; // DB 에서 못 찾았으면 null — 화면은 글만 보여 줍니다.
  final String korean; // 우리말 이름(택시 · 식당에서 보여 주는 용도)
  final bool seogwipo; // 서귀포시에 있는 곳인지
  final String? mapsUrl; // 위치를 모르면 null — 화면은 링크를 그리지 않습니다.

  const GuidePick({
    required this.theme,
    required this.name,
    required this.blurb,
    required this.spot,
    required this.korean,
    required this.seogwipo,
    required this.mapsUrl,
  });

  factory GuidePick.fromJson(Map<String, dynamic> json) => GuidePick(
        theme: json['theme'] as String,
        name: json['name'] as String,
        blurb: json['blurb'] as String,
        spot: json['spot'] == null ? null : Spot.fromJson(json['spot'] as Map<String, dynamic>),
        korean: json['korean'] as String,
        seogwipo: json['seogwipo'] as bool,
        mapsUrl: json['maps_url'] as String?,
      );
}

/// 번역 앱이 틀리는 제주 음식 카드 하나.
class MenuItem {
  final String korean;
  final String roman;
  final String? wrong; // 앱이 내놓는 틀린 이름. 없으면 null
  final String name; // 고른 말로 된 알맞은 이름
  final String what;

  const MenuItem({required this.korean, required this.roman, required this.wrong, required this.name, required this.what});

  factory MenuItem.fromJson(Map<String, dynamic> json) => MenuItem(
        korean: json['korean'] as String,
        roman: json['roman'] as String,
        wrong: json['wrong'] as String?,
        name: json['name'] as String,
        what: json['what'] as String,
      );
}

/// 공식 사이트 링크(말에 따라 주소가 다릅니다).
class GuideLink {
  final String label;
  final String url;

  const GuideLink({required this.label, required this.url});

  factory GuideLink.fromJson(Map<String, dynamic> json) =>
      GuideLink(label: json['label'] as String, url: json['url'] as String);
}

class QuizOption {
  final String theme;
  final String label;

  const QuizOption({required this.theme, required this.label});

  factory QuizOption.fromJson(Map<String, dynamic> json) =>
      QuizOption(theme: json['theme'] as String, label: json['label'] as String);
}

class QuizQuestion {
  final String id;
  final String text;
  final List<QuizOption> options;

  const QuizQuestion({required this.id, required this.text, required this.options});

  factory QuizQuestion.fromJson(Map<String, dynamic> json) => QuizQuestion(
        id: json['id'] as String,
        text: json['text'] as String,
        options: [for (final e in json['options'] as List) QuizOption.fromJson(e as Map<String, dynamic>)],
      );
}

/// 외국인용 소개 한 벌(`GET /topics/global`). 모든 글이 [lang] 의 말로 되어 있습니다.
class GlobalGuide {
  final String lang;
  final List<GuideLang> langs;
  final Map<String, String> labels; // 화면의 제목 · 단추 글자
  final GuideText hero;
  final List<GuideText> reasons;
  final List<GuideText> tips;
  final Map<String, String> themes; // 우리말 테마 → 그 말로 된 이름
  final List<GuidePick> picks;
  final List<MenuItem> menu;
  final List<GuideLink> links;
  final List<QuizQuestion> quiz;

  const GlobalGuide({
    required this.lang,
    required this.langs,
    required this.labels,
    required this.hero,
    required this.reasons,
    required this.tips,
    required this.themes,
    required this.picks,
    required this.menu,
    required this.links,
    required this.quiz,
  });

  /// 라벨이 빠졌을 때 화면이 죽지 않도록 빈 글자를 돌려줍니다.
  String label(String key) => labels[key] ?? '';

  factory GlobalGuide.fromJson(Map<String, dynamic> json) => GlobalGuide(
        lang: json['lang'] as String,
        langs: [for (final e in json['langs'] as List) GuideLang.fromJson(e as Map<String, dynamic>)],
        labels: (json['labels'] as Map).cast<String, String>(),
        hero: GuideText.fromJson(json['hero'] as Map<String, dynamic>),
        reasons: [for (final e in json['reasons'] as List) GuideText.fromJson(e as Map<String, dynamic>)],
        tips: [for (final e in json['tips'] as List) GuideText.fromJson(e as Map<String, dynamic>)],
        themes: (json['themes'] as Map).cast<String, String>(),
        picks: [for (final e in json['picks'] as List) GuidePick.fromJson(e as Map<String, dynamic>)],
        menu: [for (final e in json['menu'] as List) MenuItem.fromJson(e as Map<String, dynamic>)],
        links: [for (final e in json['links'] as List) GuideLink.fromJson(e as Map<String, dynamic>)],
        quiz: [for (final e in json['quiz'] as List) QuizQuestion.fromJson(e as Map<String, dynamic>)],
      );
}

/// 양조장 소개의 라인업 한 묶음(예: 꽃술 3종).
class LineupGroup {
  final String group;
  final List<String> items;

  const LineupGroup({required this.group, required this.items});

  factory LineupGroup.fromJson(Map<String, dynamic> json) =>
      LineupGroup(group: json['group'] as String, items: (json['items'] as List).cast<String>());
}

/// 주제를 낸 양조장의 소개. 과제 소개 영상에 나온 것만 담깁니다.
class LocalCompany {
  final String name;
  final String where;
  final String nameStory;
  final List<String> history;
  final List<LineupGroup> lineup;
  final String source; // 출처
  final String confirm; // 회사에 확인하라는 안내

  const LocalCompany({
    required this.name,
    required this.where,
    required this.nameStory,
    required this.history,
    required this.lineup,
    required this.source,
    required this.confirm,
  });

  factory LocalCompany.fromJson(Map<String, dynamic> json) => LocalCompany(
        name: json['name'] as String,
        where: json['where'] as String,
        nameStory: json['name_story'] as String,
        history: (json['history'] as List).cast<String>(),
        lineup: [for (final e in json['lineup'] as List) LineupGroup.fromJson(e as Map<String, dynamic>)],
        source: json['source'] as String,
        confirm: json['confirm'] as String,
      );
}

/// 꽃술의 꽃 하나. [inBloom] 은 서버가 고른 달 기준으로 계산해 줍니다.
class LocalFlower {
  final String id;
  final String name;
  final List<int> months;
  final String story;
  final bool inBloom;

  const LocalFlower({required this.id, required this.name, required this.months, required this.story, required this.inBloom});

  factory LocalFlower.fromJson(Map<String, dynamic> json) => LocalFlower(
        id: json['id'] as String,
        name: json['name'] as String,
        months: (json['months'] as List).cast<int>(),
        story: json['story'] as String,
        inBloom: json['in_bloom'] as bool,
      );
}

/// 전통주 도감의 술 하나.
class LocalDrink {
  final String id;
  final String name;
  final String kind;
  final String strength;
  final String story;
  final String taste;
  final List<String> pairing;

  const LocalDrink({
    required this.id,
    required this.name,
    required this.kind,
    required this.strength,
    required this.story,
    required this.taste,
    required this.pairing,
  });

  factory LocalDrink.fromJson(Map<String, dynamic> json) => LocalDrink(
        id: json['id'] as String,
        name: json['name'] as String,
        kind: json['kind'] as String,
        strength: json['strength'] as String,
        story: json['story'] as String,
        taste: json['taste'] as String,
        pairing: (json['pairing'] as List).cast<String>(),
      );
}

/// 특산품 하나. [inSeason] 은 서버가 고른 달 기준으로 계산해 줍니다.
class LocalProduct {
  final String id;
  final String name;
  final String kind;
  final String area;
  final List<int> months;
  final String note;
  final bool inSeason;

  const LocalProduct({
    required this.id,
    required this.name,
    required this.kind,
    required this.area,
    required this.months,
    required this.note,
    required this.inSeason,
  });

  factory LocalProduct.fromJson(Map<String, dynamic> json) => LocalProduct(
        id: json['id'] as String,
        name: json['name'] as String,
        kind: json['kind'] as String,
        area: json['area'] as String,
        months: (json['months'] as List).cast<int>(),
        note: json['note'] as String,
        inSeason: json['in_season'] as bool,
      );
}

class Brewery {
  final String id;
  final String name;
  final String area;
  final String town;
  final double lat;
  final double lng;
  final List<String> drinks;
  final String note;

  const Brewery({
    required this.id,
    required this.name,
    required this.area,
    required this.town,
    required this.lat,
    required this.lng,
    required this.drinks,
    required this.note,
  });

  factory Brewery.fromJson(Map<String, dynamic> json) => Brewery(
        id: json['id'] as String,
        name: json['name'] as String,
        area: json['area'] as String,
        town: json['town'] as String,
        // 서버가 정수로 줄 수도 있어서 num 으로 받습니다.
        lat: (json['lat'] as num).toDouble(),
        lng: (json['lng'] as num).toDouble(),
        drinks: (json['drinks'] as List).cast<String>(),
        note: json['note'] as String,
      );
}

/// 탐라아라길(`GET /topics/local`): 제철 특산품 · 전통주 도감 · 양조장.
class LocalGuide {
  final int month;
  final String notice; // 화면에 반드시 보여 줍니다.
  final LocalCompany company;
  final List<LocalFlower> flowers;
  final List<LocalDrink> drinks;
  final List<LocalProduct> products; // 제철인 것이 앞에 옵니다.
  final List<Brewery> breweries;

  const LocalGuide({
    required this.month,
    required this.notice,
    required this.company,
    required this.flowers,
    required this.drinks,
    required this.products,
    required this.breweries,
  });

  factory LocalGuide.fromJson(Map<String, dynamic> json) => LocalGuide(
        month: json['month'] as int,
        notice: json['notice'] as String,
        company: LocalCompany.fromJson(json['company'] as Map<String, dynamic>),
        flowers: [for (final e in json['flowers'] as List) LocalFlower.fromJson(e as Map<String, dynamic>)],
        drinks: [for (final e in json['drinks'] as List) LocalDrink.fromJson(e as Map<String, dynamic>)],
        products: [for (final e in json['products'] as List) LocalProduct.fromJson(e as Map<String, dynamic>)],
        breweries: [for (final e in json['breweries'] as List) Brewery.fromJson(e as Map<String, dynamic>)],
      );
}
