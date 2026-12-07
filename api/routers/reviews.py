"""코스 별점 후기 주소. 목록은 누구나, 쓰기·지우기는 로그인한 사람 자신의 후기만. (서비스: 제주오름)

받아 넘기고 돌려주기만 합니다. 규칙은 services/reviews.py, DB 질의는 repo.py 에 있습니다.
"""

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from auth import get_current_user, get_optional_user
from repo import get_repo
from schemas import Review, ReviewIn, ReviewList, User
from services import reviews
from services.reviews import ReviewError, Suspended

router = APIRouter(tags=["러닝 코스"])


def _course_or_404(repo, course_id: int) -> None:
    if repo.get_course(course_id) is None:
        raise HTTPException(status_code=404, detail="코스를 찾을 수 없습니다.")


@router.get("/courses/{course_id}/reviews", response_model=ReviewList)
def list_reviews(
    course_id: int,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=50),
    user: User | None = Depends(get_optional_user),
    repo=Depends(get_repo),
):
    _course_or_404(repo, course_id)
    return reviews.list_reviews(repo, course_id, user.id if user else None, page, size)


@router.put("/courses/{course_id}/reviews/mine", response_model=Review)
def save_my_review(
    course_id: int,
    body: ReviewIn,
    user: User = Depends(get_current_user),
    repo=Depends(get_repo),
):
    _course_or_404(repo, course_id)
    try:
        return reviews.save_review(repo, course_id, user.id, body.rating, body.body, body.nickname)
    except Suspended as e:
        raise HTTPException(status_code=403, detail=str(e))
    except ReviewError as e:
        raise HTTPException(status_code=422, detail=str(e))


@router.delete("/courses/{course_id}/reviews/mine", status_code=204)
def delete_my_review(course_id: int, user: User = Depends(get_current_user), repo=Depends(get_repo)):
    reviews.delete_review(repo, course_id, user.id)
    return Response(status_code=204)
