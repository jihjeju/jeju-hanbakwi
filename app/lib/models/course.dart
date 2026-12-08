// docs/api.md 의 "Course (오름 러닝 코스)" 모양을 그대로 옮긴 자료 클래스입니다.
// 길(path)·높이(profile)·모양(shape)의 점은 서버와 같은 순서 [경도, 위도] / [거리 m, 높이 m] 로 둡니다.

typedef Pt = List<double>; // [경도, 위도] 또는 [거리, 높이]

List<Pt> _points(Object? json) => [
  for (final p in (json as List? ?? const []))
    [for (final v in (p as List)) (v as num).toDouble()],
];

/// 코스가 지나는 오름 하나 (코스 모양 그림·지도에 ▲ 로 표시)
class ViaOreum {
  final String name;
  final double lat;
  final double lng;
  const ViaOreum({required this.name, required this.lat, required this.lng});

  factory ViaOreum.fromJson(Map<String, dynamic> j) =>
      ViaOreum(name: j['name'] as String, lat: (j['lat'] as num).toDouble(), lng: (j['lng'] as num).toDouble());
}

/// 출입 상태를 그렇게 정한 근거 하나
class AccessNote {
  final String text; // 설명
  final String source; // 출처 주소 또는 "OpenStreetMap"
  final String checked; // 확인한 날 YYYY-MM-DD
  const AccessNote({required this.text, required this.source, required this.checked});

  factory AccessNote.fromJson(Map<String, dynamic> j) =>
      AccessNote(text: j['text'] as String? ?? '', source: j['source'] as String? ?? '', checked: j['checked'] as String? ?? '');
}

/// 러닝 코스 (목록용 — 길·높이 자료 없음)
class CourseSummary {
  final int id;
  final String kind; // loop(오름 둘레) · link(오름 잇기)
  final String name;
  final int oreumId;
  final List<String> via; // 지나는 오름 이름들
  final int distanceM;
  final int ascentM; // 오르막 합계
  final double maxGrade; // 가장 가파른 곳 경사(%)
  final String difficulty; // 쉬움 · 보통 · 어려움
  final int minutes; // 예상 시간(분)
  final int kcal; // 65kg 기준
  final double startLat; // 출발점 = 도착점
  final double startLng;
  final int? awayM; // 기준 위치에서 출발점까지(위치를 줬을 때만)
  final int no; // 고유 번호: 제주시청에서 가까운 순 1번부터 (거르기·정렬과 상관없이 늘 같음 — 카드·지도 번호)
  final String? imageUrl; // 중심 오름 사진 — 서버는 보내지만 화면에서는 쓰지 않음(모든 코스를 코스 그림으로)
  final String? imageCredit; // 저작자 · 라이선스 — 사진과 함께 꼭 보여 줌
  final String? imageSourceUrl;
  final List<ViaOreum> viaOreums;
  final List<Pt> shape; // 그 코스의 실제 길을 48점 안팎으로 줄인 것 [경도, 위도]
  final String access; // 출입 상태: 출입 금지 · 사유지 주의 · 일부 통제 · 확인됨 · 확인 안 됨
  final List<AccessNote> accessNotes; // 그렇게 정한 근거
  final double? ratingAvg; // 후기 별점 평균(소수 한 자리). 후기가 없으면 null
  final int reviewCount; // 후기 수

  const CourseSummary({
    required this.id,
    required this.kind,
    required this.name,
    required this.oreumId,
    required this.via,
    required this.distanceM,
    required this.ascentM,
    required this.maxGrade,
    required this.difficulty,
    required this.minutes,
    required this.kcal,
    required this.startLat,
    required this.startLng,
    this.awayM,
    this.no = 0,
    this.imageUrl,
    this.imageCredit,
    this.imageSourceUrl,
    this.viaOreums = const [],
    this.shape = const [],
    this.access = '확인 안 됨',
    this.accessNotes = const [],
    this.ratingAvg,
    this.reviewCount = 0,
  });

  factory CourseSummary.fromJson(Map<String, dynamic> j) => CourseSummary(
    id: j['id'] as int,
    kind: j['kind'] as String,
    name: j['name'] as String,
    oreumId: j['oreum_id'] as int,
    via: [for (final v in (j['via'] as List? ?? const [])) v as String],
    distanceM: j['distance_m'] as int,
    ascentM: j['ascent_m'] as int,
    maxGrade: (j['max_grade'] as num).toDouble(),
    difficulty: j['difficulty'] as String,
    minutes: j['minutes'] as int,
    kcal: j['kcal'] as int,
    startLat: (j['start_lat'] as num).toDouble(),
    startLng: (j['start_lng'] as num).toDouble(),
    awayM: j['away_m'] as int?,
    no: j['no'] as int? ?? 0,
    imageUrl: j['image_url'] as String?,
    imageCredit: j['image_credit'] as String?,
    imageSourceUrl: j['image_source_url'] as String?,
    viaOreums: [for (final o in (j['via_oreums'] as List? ?? const [])) ViaOreum.fromJson(o as Map<String, dynamic>)],
    shape: _points(j['shape']),
    // 서버가 옛 모양(access 없음)으로 답해도 깨지지 않게 기본값
    access: j['access'] as String? ?? '확인 안 됨',
    accessNotes: [for (final n in (j['access_notes'] as List? ?? const [])) AccessNote.fromJson(n as Map<String, dynamic>)],
    // 옛 서버(후기 기능 전)는 이 칸이 없음 → 후기 없음으로
    ratingAvg: (j['rating_avg'] as num?)?.toDouble(),
    reviewCount: j['review_count'] as int? ?? 0,
  );

  /// 중심 오름 이름 (사진 설명에 씀)
  String get oreumName => via.isNotEmpty ? via.first : name;
}

/// 코스를 짧게 줄인 왕복 버전 하나 (숫자만 — 길은 `GET /courses/{id}/short` 로 받음)
class ShortOption {
  final int km;
  final int distanceM;
  final int ascentM;
  final double maxGrade;
  final String difficulty;
  final int minutes;
  final int kcal;
  const ShortOption({
    required this.km,
    required this.distanceM,
    required this.ascentM,
    required this.maxGrade,
    required this.difficulty,
    required this.minutes,
    required this.kcal,
  });

  factory ShortOption.fromJson(Map<String, dynamic> j) => ShortOption(
    km: j['km'] as int,
    distanceM: j['distance_m'] as int,
    ascentM: j['ascent_m'] as int,
    maxGrade: (j['max_grade'] as num).toDouble(),
    difficulty: j['difficulty'] as String,
    minutes: j['minutes'] as int,
    kcal: j['kcal'] as int,
  );
}

/// 코스 한 곳 — 길과 높이까지
class Course extends CourseSummary {
  final List<Pt> path; // [[경도, 위도], ...]
  final List<Pt> profile; // [[출발부터 거리 m, 높이 m], ...]
  final int? shortKm; // 짧게 줄인 코스(왕복)면 그 km, 원래 코스면 null
  final List<ShortOption> shortOptions; // 짧게 줄여 달릴 수 있는 버전들 (원래 코스에만)

  Course._(CourseSummary s, {required this.path, required this.profile, this.shortKm, this.shortOptions = const []})
    : super(
        id: s.id,
        kind: s.kind,
        name: s.name,
        oreumId: s.oreumId,
        via: s.via,
        distanceM: s.distanceM,
        ascentM: s.ascentM,
        maxGrade: s.maxGrade,
        difficulty: s.difficulty,
        minutes: s.minutes,
        kcal: s.kcal,
        startLat: s.startLat,
        startLng: s.startLng,
        awayM: s.awayM,
        no: s.no,
        imageUrl: s.imageUrl,
        imageCredit: s.imageCredit,
        imageSourceUrl: s.imageSourceUrl,
        viaOreums: s.viaOreums,
        shape: s.shape,
        access: s.access,
        accessNotes: s.accessNotes,
        ratingAvg: s.ratingAvg,
        reviewCount: s.reviewCount,
      );

  // 옛 서버 · 예전에 저장한 오프라인 코스에는 short_* 칸이 없음 → 원래 코스 · 후보 없음으로
  factory Course.fromJson(Map<String, dynamic> j) => Course._(
    CourseSummary.fromJson(j),
    path: _points(j['path']),
    profile: _points(j['profile']),
    shortKm: j['short_km'] as int?,
    shortOptions: [for (final o in (j['short_options'] as List? ?? const [])) ShortOption.fromJson(o as Map<String, dynamic>)],
  );
}

/// 코스 목록 응답
class CourseList {
  final List<CourseSummary> items;
  final int total;
  final String source; // 출처 표시 글 (화면에 꼭 보여 줌)
  /// "더 보기" 때 그대로 cursor 로 보낼 값(뜻은 풀지 않음). 끝이면 null — 옛 서버도 없어서 null(더 보기 숨김)
  final String? nextCursor;
  const CourseList({required this.items, required this.total, required this.source, this.nextCursor});

  factory CourseList.fromJson(Map<String, dynamic> j) => CourseList(
    items: [for (final c in (j['items'] as List)) CourseSummary.fromJson(c as Map<String, dynamic>)],
    total: j['total'] as int,
    source: j['source'] as String? ?? '',
    nextCursor: j['next_cursor'] as String?,
  );
}
