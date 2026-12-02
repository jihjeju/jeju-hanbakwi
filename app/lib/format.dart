// 코스 화면에서 쓰는 글자 만들기·선택지 (순수 함수 — 화면 없이 테스트: test/format_test.dart).
// 웹(web/src/lib/course.ts)과 같은 규칙·같은 결과를 냅니다.

/// 코스 찾기 목록·지도에 한 번에 보여 줄 코스 수 ("더 보기" 마다 이만큼 더)
const int listSize = 10;

/// "더 보기" 로 늘릴 수 있는 최대 개수 (서버 /courses 의 size 최대와 같음)
const int listMax = 200;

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
];

const difficulties = ['쉬움', '보통', '어려움'];

/// 위치를 모를 때 기준점: 제주시청 (웹과 같음)
const defaultPosition = (lat: 33.4996, lng: 126.5312, label: '제주시청');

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

/// 출발점까지 거리 안내: "제주시청에서 1.8km". 거리가 없으면 빈 글.
String formatAway(int? m, {String from = '제주시청'}) => m == null ? '' : '$from에서 ${formatDistance(m)}';

String kindLabel(String kind) => kind == 'link' ? '오름 잇기' : '오름 둘레';

enum Tone { easy, normal, hard }

/// 난이도 → 색 단계
Tone difficultyTone(String d) => d == '어려움' ? Tone.hard : (d == '보통' ? Tone.normal : Tone.easy);

/// 검색어 다듬기: 앞뒤 빈칸을 없애고 30자까지 (서버 q 와 같은 제한)
String cleanSearch(String? text) {
  final t = (text ?? '').trim();
  return t.length > 30 ? t.substring(0, 30) : t;
}

/// 출발점 길 안내(카카오맵). 이름과 좌표만 주소에 넣습니다.
String directionsUrl(String name, double lat, double lng) =>
    'https://map.kakao.com/link/to/${Uri.encodeComponent('$name 출발점')},$lat,$lng';

/// OpenStreetMap 에서 출발점 보기
String osmUrl(double lat, double lng) => 'https://www.openstreetmap.org/?mlat=$lat&mlon=$lng#map=16/$lat/$lng';
