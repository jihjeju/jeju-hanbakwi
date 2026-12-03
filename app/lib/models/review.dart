// docs/api.md 의 "코스 별점 후기" 모양을 옮긴 자료 클래스입니다.

/// 후기 하나. 이메일·사용자 ID 는 서버가 내보내지 않아 여기에도 없습니다.
class Review {
  final int id;
  final int courseId;
  final String nickname; // 글쓴이가 정한 이름(비우면 서버가 "러너")
  final double rating; // 0~5, 0.5 단위
  final String body; // 짧은 글(비어 있을 수 있음)
  final String createdAt; // ISO 시간 글
  final String updatedAt;
  final bool mine; // 로그인한 사람 자신의 후기인지

  const Review({
    required this.id,
    required this.courseId,
    required this.nickname,
    required this.rating,
    this.body = '',
    this.createdAt = '',
    this.updatedAt = '',
    this.mine = false,
  });

  factory Review.fromJson(Map<String, dynamic> j) => Review(
    id: j['id'] as int,
    courseId: j['course_id'] as int,
    nickname: j['nickname'] as String? ?? '러너',
    rating: (j['rating'] as num).toDouble(),
    body: j['body'] as String? ?? '',
    createdAt: j['created_at'] as String? ?? '',
    updatedAt: j['updated_at'] as String? ?? '',
    mine: j['mine'] as bool? ?? false,
  );

  /// 날짜만 "2026.12.03" (고쳤으면 고친 날)
  String get dateLabel {
    final t = DateTime.tryParse(updatedAt.isNotEmpty ? updatedAt : createdAt)?.toLocal();
    if (t == null) return '';
    String two(int n) => n.toString().padLeft(2, '0');
    return '${t.year}.${two(t.month)}.${two(t.day)}';
  }
}

/// 후기 목록 응답 `GET /courses/{id}/reviews`
class ReviewList {
  final List<Review> items; // 최근에 쓰거나 고친 순
  final int total;
  final double? ratingAvg; // 후기가 없으면 null
  final int reviewCount;
  final Review? mine; // 로그인했고 내 후기가 있으면

  const ReviewList({this.items = const [], this.total = 0, this.ratingAvg, this.reviewCount = 0, this.mine});

  factory ReviewList.fromJson(Map<String, dynamic> j) => ReviewList(
    items: [for (final r in (j['items'] as List? ?? const [])) Review.fromJson(r as Map<String, dynamic>)],
    total: j['total'] as int? ?? 0,
    ratingAvg: (j['rating_avg'] as num?)?.toDouble(),
    reviewCount: j['review_count'] as int? ?? 0,
    mine: j['mine'] == null ? null : Review.fromJson(j['mine'] as Map<String, dynamic>),
  );
}
