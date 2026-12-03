"""코스 별점 후기 (일). 주소 파일(routers/reviews.py)은 이 함수만 부릅니다.

- 한 사람은 한 코스에 후기 하나: 다시 쓰면 덮어씁니다(DB 의 unique(course_id, user_id)).
- user_id 는 auth.py 가 토큰으로 확인한 값만 받습니다. 화면에는 user_id·이메일을 내보내지 않습니다.
"""

from datetime import datetime, timezone

DEFAULT_NICKNAME = "러너"


class ReviewError(ValueError):
    """요청 값이 규칙에 맞지 않음 → 주소에서 422 로 바꿉니다."""


def check_rating(rating: float) -> float:
    """0~5, 0.5 단위만 받습니다. 4.49999 같은 소수 오차는 0.5 단위로 맞춰 봅니다."""
    doubled = round(rating * 2)
    if not 0 <= rating <= 5 or abs(rating * 2 - doubled) > 1e-6:
        raise ReviewError("별점은 0~5 사이 0.5 단위로 골라 주세요.")
    return doubled / 2


def public(row: dict, user_id: str | None = None) -> dict:
    """DB 한 줄 → 화면에 줄 모양(user_id 를 빼고, 내 것인지만 알려 줌)."""
    return {
        "id": row["id"],
        "course_id": row["course_id"],
        "nickname": row["nickname"],
        "rating": float(row["rating"]),
        "body": row["body"],
        "created_at": str(row["created_at"]),
        "updated_at": str(row["updated_at"]),
        "mine": user_id is not None and row["user_id"] == user_id,
    }


def list_reviews(repo, course_id: int, user_id: str | None, page: int = 1, size: int = 20) -> dict:
    rows, total = repo.list_reviews(course_id, page, size)
    stats = repo.review_stats().get(course_id, {})
    mine = repo.get_review(course_id, user_id) if user_id else None
    return {
        "items": [public(r, user_id) for r in rows],
        "total": total,
        "rating_avg": stats.get("rating_avg"),
        "review_count": stats.get("review_count", 0),
        "mine": public(mine, user_id) if mine else None,
    }


def save_review(repo, course_id: int, user_id: str, rating: float, body: str, nickname: str) -> dict:
    row = {
        "course_id": course_id,
        "user_id": user_id,
        "rating": check_rating(rating),
        "body": body.strip(),
        "nickname": nickname.strip() or DEFAULT_NICKNAME,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    return public(repo.save_review(row), user_id)


def delete_review(repo, course_id: int, user_id: str) -> None:
    repo.delete_review(course_id, user_id)
