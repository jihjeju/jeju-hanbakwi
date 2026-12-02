// 기업 주제 샘플 응답 (docs/api.md 의 모양). support.dart 의 FakeApi 와 테스트가 함께 씁니다.
// support.dart 가 이 파일을 내보내므로 테스트는 support.dart 만 가져오면 됩니다.

import 'support.dart';

List<Map<String, dynamic>> topicsJson() => [
  for (final (id, company, field) in [('coast', '트윈쉽스', '관광'), ('global', '함께공', '다문화'), ('local', '탐라아라길', '지역 특산')])
    {
      'id': id,
      'company': company,
      'field': field,
      'question': '$company 의 질문',
      'title': '$id 샘플 기능',
      'summary': '$id 요약',
      'brief': {
        'scope': '$id 범위',
        'target': '$id 대상',
        'format': '$id 형식',
        'story': '$id 제주 이야기',
        'rules': ['$id 규칙 하나', '$id 규칙 둘'],
        'present': ['$id 발표 하나'],
        'notice': '학습용 결과물입니다. 공식 안내가 아닙니다.',
      },
    },
];

Map<String, dynamic> coastJson() => {
  'sections': [
    {'id': 'north', 'label': '북쪽 해안', 'count': 2},
    {'id': 'east', 'label': '동쪽', 'count': 1},
    {'id': 'south', 'label': '남쪽', 'count': 0},
    {'id': 'west', 'label': '서쪽', 'count': 0},
  ],
  'kinds': ['포구 · 항', '해변', '해안 명소'],
  'items': [
    {...spotJson(id: 1, title: '함덕 해변'), 'kind': '해변', 'section': 'north'},
    {...spotJson(id: 2, title: '김녕 포구'), 'kind': '포구 · 항', 'section': 'north'},
    {...spotJson(id: 3, title: '성산 해안'), 'kind': '해안 명소', 'section': 'east'},
  ],
  'story': {
    'title': '해녀의 바다 낱말',
    'intro': '바다에서 쓰는 제주어입니다.',
    'words': [
      {'word': '바당', 'meaning': '바다'},
      {'word': '물질', 'meaning': '해녀의 바다 일'},
    ],
  },
  'manners': ['해녀 작업장은 보기만 합니다.'],
  'official': {
    'note': '운항 시간은 공식 안내를 보세요.',
    'links': [
      {'label': '비짓제주', 'what': '관광지 안내', 'url': 'https://www.visitjeju.net'},
    ],
  },
};

Map<String, dynamic> globalJson({String lang = 'en'}) => {
  'lang': lang,
  'langs': [
    {'code': 'en', 'label': 'English'},
    {'code': 'zh-TW', 'label': '繁體中文'},
    {'code': 'zh', 'label': '简体中文'},
    {'code': 'ja', 'label': '日本語'},
  ],
  'labels': {
    'why': 'Why Jeju',
    'quiz': 'Find your Jeju',
    'quiz_hint': 'Pick one answer each',
    'result': 'Your Jeju is',
    'retry': 'Start over',
    'picks': 'Places to start with',
    'tips': 'Good to know',
    'detail': 'See details',
    'more': 'See more',
    'korean_note': 'Names are shown in Korean on signs.',
    'menu': 'Read the menu',
    'menu_hint': 'Show this to the staff',
    'wrong': 'Apps say',
    'map': 'Open in Google Maps',
    'korean': 'Korean name',
    'seogwipo': 'Seogwipo',
    'links': 'Official sites',
    'learning': 'Student project.',
  },
  'hero': {'title': 'Hello Jeju', 'body': 'An island of sea and hills.'},
  'reasons': [
    {'title': 'Nature', 'body': 'Volcanic scenery.'},
  ],
  'tips': [
    {'title': 'Rent a car', 'body': 'Buses are slow.'},
  ],
  'themes': {'바다': 'Sea', '오름': 'Hills'},
  'picks': [
    {
      'theme': '바다',
      'name': 'Udo Island',
      'blurb': 'A small island.',
      'spot': spotJson(id: 1, title: '우도'),
      'korean': '우도',
      'seogwipo': false,
      'maps_url': 'https://www.google.com/maps/search/?api=1&query=33.5,126.95',
    },
    {
      'theme': '오름',
      'name': 'Saebyeol Oreum',
      'blurb': 'Sunset hill.',
      'spot': null,
      'korean': '새별오름',
      'seogwipo': true,
      'maps_url': null,
    },
  ],
  'menu': [
    {'korean': '몸국', 'roman': 'Momguk', 'wrong': 'Body Soup', 'name': 'Gulfweed and pork soup', 'what': 'A soup of seaweed.'},
    {'korean': '빙떡', 'roman': 'Bingtteok', 'wrong': null, 'name': 'Buckwheat roll', 'what': 'A plain roll.'},
  ],
  'links': [
    {'label': 'Visit Jeju (official tourism site)', 'url': 'https://www.visitjeju.net/en'},
  ],
  'quiz': [
    {
      'id': 'q1',
      'text': 'Pick a morning',
      'options': [
        {'theme': '바다', 'label': 'Beach walk'},
        {'theme': '오름', 'label': 'Hill hike'},
      ],
    },
    {
      'id': 'q2',
      'text': 'Pick a dinner',
      'options': [
        {'theme': '바다', 'label': 'Seafood'},
        {'theme': '오름', 'label': 'Black pork'},
      ],
    },
  ],
};

Map<String, dynamic> localJson({int month = 11}) => {
  'month': month,
  'notice': '수업용 샘플 자료입니다.',
  'company': {
    'name': '탐라아라길 양조장',
    'where': '제주시 구좌읍',
    'name_story': '아라는 바다를 뜻합니다.',
    'history': ['2020년에 문을 열었습니다.'],
    'lineup': [
      {'group': '꽃술 3종', 'items': ['동백꽃', '유채꽃', '메밀꽃']},
    ],
    'source': '과제 소개 영상',
    'confirm': '도수와 원료는 회사에 확인하세요.',
  },
  'flowers': [
    {'id': 'camellia', 'name': '동백', 'months': [12, 1, 2, 3], 'story': '겨울에 핍니다.', 'in_bloom': month == 12},
    {'id': 'canola', 'name': '유채', 'months': [3, 4], 'story': '봄에 핍니다.', 'in_bloom': month == 3},
    {'id': 'buckwheat', 'name': '메밀', 'months': [9, 10, 11], 'story': '가을에 핍니다.', 'in_bloom': month == 11},
  ],
  'drinks': [
    {
      'id': 'omegi',
      'name': '오메기술',
      'kind': '맑은 술(약주)',
      'strength': '13~16도',
      'story': '조로 빚습니다.',
      'taste': '은은한 단맛',
      'pairing': ['옥돔구이', '빙떡'],
    },
  ],
  'products': [
    {'id': 'bangeo', 'name': '방어', 'kind': '수산물', 'area': '모슬포', 'months': [11, 12], 'note': '겨울 방어', 'in_season': month == 11},
    {'id': 'gam', 'name': '한라봉', 'kind': '과일', 'area': '서귀포', 'months': [1, 2], 'note': '새콤달콤', 'in_season': false},
  ],
  'breweries': [
    {'id': 'saemju', 'name': '제주샘주', 'area': '제주시', 'town': '애월읍', 'lat': 33.433, 'lng': 126, 'drinks': ['오메기술'], 'note': '마을 양조장'},
  ],
};
