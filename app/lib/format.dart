// 코스 화면에서 쓰는 글자 만들기·선택지 (순수 함수 — 화면 없이 테스트: test/format_test.dart).
// 웹(web/src/lib/course.ts)과 같은 규칙·같은 결과를 냅니다.

/// 코스 찾기 목록·지도에 한 번에 보여 줄 코스 수 ("더 보기" 마다 이만큼 더)
const int listSize = 10;

/// "더 보기" 로 늘릴 수 있는 최대 개수 (서버 /courses 의 size 최대와 같음)
const int listMax = 200;

/// "더 보기"로 받은 묶음을 붙입니다. 이미 있는 번호(id)는 다시 붙이지 않습니다(같은 묶음이 두 번 와도 겹치지 않게).
/// 웹 lib/cursorList.ts 의 appendPage 와 같은 규칙입니다.
List<T> appendNew<T>(List<T> items, List<T> page, Object Function(T) idOf) {
  final seen = {for (final x in items) idOf(x)};
  return [...items, ...page.where((x) => seen.add(idOf(x)))];
}

/// 거리 칩. value 는 서버 /courses 의 band 값과 같습니다.
const bands = [
  (value: '', label: '전체'),
  (value: '0-3', label: '~3km'),
  (value: '3-5', label: '3~5km'),
  (value: '5-10', label: '5~10km'),
  (value: '10-', label: '10km~'),
];

const sorts = [
  (value: 'near', label: '가까운 순'),
  (value: 'easy', label: '완만한 순'),
  (value: 'short', label: '짧은 순'),
  (value: 'long', label: '긴 순'),
  (value: 'no', label: '번호 순'),
  (value: 'name', label: '가나다 순'),
  (value: 'rating', label: '별점 순'),
];

const difficulties = ['쉬움', '보통', '어려움'];

/// 위치를 모를 때 기준점: 제주시청 (웹과 같음)
const defaultPosition = (lat: 33.4996, lng: 126.5312, label: '제주시청');

/// 제주도 안인지 (서버 artrun_live.JEJU_BOX 와 같은 범위). 밖이면 "가까운 순"을 제주시청 기준으로 둡니다.
bool inJeju(double lat, double lng) => lat >= 33.1 && lat <= 33.6 && lng >= 126.1 && lng <= 127.0;

/// 카드·지도에 쓸 번호: 코스 고유 번호(no). 예전 서버 응답처럼 번호가 없으면(0) 목록 순서(index+1)로 대신함 (웹 courseNo 와 같음)
int courseNumber(int no, int index) => no > 0 ? no : index + 1;

/// 4820 → "4.8km", 950 → "950m", 12400 → "12km"
String formatDistance(num m) {
  if (m < 1000) return '${m.round()}m';
  return '${(m / 1000).toStringAsFixed(m < 10000 ? 1 : 0)}km';
}

/// 36 → "36분", 95 → "1시간 35분", 120 → "2시간"
String formatMinutes(int min) {
  if (min < 60) return '$min분';
  final h = min ~/ 60;
  final m = min % 60;
  return m == 0 ? '$h시간' : '$h시간 $m분';
}

/// 짧게 줄인 코스 꼬리표: 3 → "3km 왕복" (출발점에서 갔다가 같은 길로 돌아옴)
String shortLabel(int km) => '${km}km 왕복';

/// 출발점까지 거리 안내: "제주시청에서 1.8km". 거리가 없으면 빈 글.
String formatAway(int? m, {String from = '제주시청'}) => m == null ? '' : '$from에서 ${formatDistance(m)}';

/// 이름 뒤에 붙일 "을/를": 마지막 글자에 받침이 있으면 "을", 없으면 "를". 한글로 끝나지 않으면 "을(를)"
String eulReul(String name) {
  final t = name.trim();
  final code = t.isEmpty ? 0 : t.codeUnitAt(t.length - 1);
  if (code < 0xAC00 || code > 0xD7A3) return '을(를)';
  return (code - 0xAC00) % 28 == 0 ? '를' : '을';
}

String kindLabel(String kind) => kind == 'link' ? '오름 잇기' : '오름 둘레';

enum Tone { easy, normal, hard }

/// 난이도 → 색 단계
Tone difficultyTone(String d) => d == '어려움' ? Tone.hard : (d == '보통' ? Tone.normal : Tone.easy);

/// 목록·지도·추천에 부르는 출입 상태: "출입 금지"(자연휴식년제 등)만 뺌 (웹 LIST_ACCESS 와 같음)
/// 확인된 코스가 아직 적어서 "확인됨"만 보여 주면 목록이 비기 때문에, 나머지는 배지로 알립니다.
const listAccess = ['사유지 주의', '일부 통제', '확인됨', '확인 안 됨'];

enum AccessTone { closed, caution, ok, unknown }

/// 출입 상태 → 배지 색 종류
AccessTone accessTone(String a) => switch (a) {
  '출입 금지' => AccessTone.closed,
  '사유지 주의' || '일부 통제' => AccessTone.caution,
  '확인됨' => AccessTone.ok,
  _ => AccessTone.unknown,
};

/// 카드에는 알릴 것이 있을 때만 배지 (대부분인 "확인 안 됨"까지 붙이면 배지가 눈에 안 띔)
bool showAccessOnCard(String a) => a != '확인 안 됨';

/// 상세 화면의 출입 상태 설명 (웹 ACCESS_HELP 와 같은 글)
const accessHelp = {
  '출입 금지': '자연휴식년제 등으로 지금은 들어갈 수 없는 오름을 지나요. 목록과 추천에서는 뺐어요.',
  '사유지 주의': "땅 주인이 출입을 막았거나 '출입 금지·사유'로 표시된 길을 지나요. 현장 안내판을 꼭 확인하세요.",
  '일부 통제': '지나는 오름의 정상부 등 일부가 닫혀 있어요. 둘레 길은 대개 지날 수 있지만 통제 구역에는 들어가지 마세요.',
  '확인됨': '근거를 보고 달릴 수 있다고 확인한 코스예요. 그래도 현장 안내를 따라 주세요.',
  '확인 안 됨': '지도 자료로 자동으로 만든 코스라 아직 실제로 확인하지 않았어요. 막힌 길이 있으면 현장 안내를 따라 주세요.',
};

/// 근거 출처를 링크로 열 수 있는가 (OSM 근거는 주소가 아니라 "OpenStreetMap")
bool isLink(String source) => source.startsWith('http://') || source.startsWith('https://');

/// 검색어 다듬기: 앞뒤 빈칸을 없애고 30자까지 (서버 q 와 같은 제한)
String cleanSearch(String? text) {
  final t = (text ?? '').trim();
  return t.length > 30 ? t.substring(0, 30) : t;
}

/// "내 위치 근처"로 볼 거리(곧은 거리, m). 이보다 멀면 "근처에 코스가 없어요" + 가장 가까운 코스 길 안내 — 웹 NEAR_LIMIT_M 과 같음
const int nearLimitM = 5000;

/// 내 위치 근처에 코스가 없을 때 가장 가까운 코스, 근처에 있으면 null.
/// ♥ 코스가 맨 위로 올라올 수 있어 첫 칸이 아니라 목록 전체에서 가장 가까운 것을 고릅니다. 거리를 모르면 null.
T? nearestIfFar<T>(List<T> courses, int? Function(T) awayOf, {int limitM = nearLimitM}) {
  T? best;
  int? bestM;
  for (final c in courses) {
    final m = awayOf(c);
    if (m != null && (bestM == null || m < bestM)) {
      best = c;
      bestM = m;
    }
  }
  return bestM != null && bestM > limitM ? best : null;
}

/// 출발점 길 안내(카카오맵). 이름과 좌표만 주소에 넣습니다.
String directionsUrl(String name, double lat, double lng) =>
    'https://map.kakao.com/link/to/${Uri.encodeComponent('$name 출발점')},$lat,$lng';

/// OpenStreetMap 에서 출발점 보기
String osmUrl(double lat, double lng) => 'https://www.openstreetmap.org/?mlat=$lat&mlon=$lng#map=16/$lat/$lng';

// ---- 아트런 (웹 lib/artrun.ts 와 같음) ----

/// 완성도 말: 도형이 얼마나 알아보기 쉬운지
String artScoreLabel(int score) => score >= 80 ? '또렷해요' : (score >= 65 ? '알아볼 만해요' : '조금 뭉개져요');

/// 차도 비율 말: 30% 넘으면 조심
({String text, bool caution}) artRoadLabel(int? pct) => pct == null
    ? (text: '차도 비율 확인 안 됨', caution: false)
    : (pct >= 30 ? (text: '차도 $pct% · 인도로 달리세요', caution: true) : (text: '차도 $pct%', caution: false));

/// GPX 파일·화면에 쓰는 코스 이름
String artrunName(String shapeName, String zoneName, int rank) => '아트런 $shapeName · $zoneName $rank안';

// ---- 별점 후기 (0~5, 0.5 단위 — 서버 /courses/{id}/reviews 와 같은 규칙) ----

/// 아무 숫자를 별점 값으로: 0.5 단위로 반올림하고 0~5 안으로 (서버가 0.5 단위가 아니면 422 를 내므로 보내기 전에 맞춤)
double roundRating(num v) => ((v * 2).round() / 2).clamp(0, 5).toDouble();

/// 별 다섯 개를 그릴 때 각 별이 얼마나 찰지: 1(꽉) · 0.5(반) · 0(빈). 4.5 → [1,1,1,1,0.5]
/// 평균(4.2 등)도 0.5 단위로 반올림해서 그림 (4.2 → 4, 4.3 → 4.5)
List<double> starFills(num rating) {
  final r = roundRating(rating);
  return [for (var i = 0; i < 5; i++) (r - i).clamp(0, 1).toDouble()];
}

/// 별을 눌러 고른 값: i번째 별(0부터)의 왼쪽 반을 누르면 i+0.5, 오른쪽 반이면 i+1
double ratingFromTap(int star, {required bool leftHalf}) => roundRating(star + (leftHalf ? 0.5 : 1));

/// 4.5 → "4.5", 4 → "4.0" (별점은 늘 소수 한 자리로)
String formatRatingValue(num v) => v.toStringAsFixed(1);

/// 카드·상세 머리의 평균 별점: "★4.5 (3)". 후기가 없으면 빈 글(화면은 숨김)
String formatRatingSummary(double? avg, int count) =>
    (count <= 0 || avg == null) ? '' : '★${formatRatingValue(avg)} ($count)';
