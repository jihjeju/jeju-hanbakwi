"""오름 러닝 코스 주소: 목록(거리 칩·정렬), 한 곳. 누구나 볼 수 있습니다. (서비스: 제주오름)

받아 넘기고 돌려주기만 합니다. 거르기·정렬은 services/courses.py, DB 질의는 repo.py 에 있습니다.
"""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query

from repo import get_repo
from schemas import Course, CourseList, TodayCourses
from services import courses, today, weather
from services.access import STATUSES
from services.paging import CursorError

router = APIRouter(tags=["러닝 코스"])

Band = Literal["0-3", "3-5", "5-10", "10-"]
Sort = Literal["near", "easy", "short", "long", "no", "name", "rating"]
Difficulty = Literal["쉬움", "보통", "어려움"]


@router.get("/courses", response_model=CourseList)
def list_courses(
    band: Band | None = Query(default=None, description="거리 칩 (km)"),
    difficulty: Difficulty | None = None,
    oreum_id: int | None = None,
    q: str = Query(default="", max_length=30, description="코스·오름 이름 일부"),
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
    sort: Sort = "near",
    size: int = Query(default=30, ge=1, le=200),
    cursor: str | None = Query(default=None, max_length=20, description="앞 응답의 next_cursor (처음에는 비움)"),
    ids: str = Query(default="", max_length=2000, description="이 id 들의 코스만 (쉼표로 구분) — 내 코스"),
    access: str = Query(default="", max_length=100, description="이 출입 상태의 코스만 (쉼표로 구분)"),
    fav: str = Query(default="", max_length=2000, description="즐겨찾기한 코스 id (쉼표로 구분) — 맨 위에 둠"),
    repo=Depends(get_repo),
):
    try:
        id_list = [int(x) for x in ids.split(",") if x.strip()][:200]
        fav_list = [int(x) for x in fav.split(",") if x.strip()][:200]
    except ValueError:
        raise HTTPException(status_code=422, detail="ids · fav 는 쉼표로 구분한 숫자여야 합니다.")
    access_list = [x.strip() for x in access.split(",") if x.strip()]
    if any(x not in STATUSES for x in access_list):
        raise HTTPException(status_code=422, detail=f"access 는 {' · '.join(STATUSES)} 중에서 고릅니다.")
    try:
        return courses.find_courses(
            repo,
            band=band or "",
            difficulty=difficulty or "",
            oreum_id=oreum_id,
            q=q.strip(),
            lat=lat,
            lng=lng,
            sort=sort,
            size=size,
            cursor=cursor,
            ids=id_list or None,
            access=access_list or None,
            fav=fav_list or None,
        )
    except CursorError as e:
        raise HTTPException(status_code=422, detail=str(e))


# /courses/{course_id} 보다 먼저 적어야 "today" 가 코스 id 로 읽히지 않습니다.
@router.get("/courses/today", response_model=TodayCourses)
def today_courses(
    lat: float | None = Query(default=None, ge=-90, le=90, description="기준 위치 (없으면 제주시청)"),
    lng: float | None = Query(default=None, ge=-180, le=180),
    repo=Depends(get_repo),
):
    try:
        return today.today_courses(repo, lat, lng)
    except weather.WeatherUnavailable:
        raise HTTPException(status_code=503, detail="날씨 정보를 잠시 가져올 수 없어요.")


@router.get("/courses/{course_id}", response_model=Course)
def get_course(
    course_id: int,
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
    repo=Depends(get_repo),
):
    course = courses.get_course(repo, course_id, lat, lng)
    if course is None:
        raise HTTPException(status_code=404, detail="코스를 찾을 수 없습니다.")
    return course


@router.get("/courses/{course_id}/short", response_model=Course)
def get_short_course(
    course_id: int,
    km: int = Query(ge=1, le=20, description="줄인 거리(km) — 출발점에서 갔다 되돌아오는 왕복"),
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
    repo=Depends(get_repo),
):
    try:
        course = courses.get_short_course(repo, course_id, km, lat, lng)
    except courses.ShortTooLong as e:
        raise HTTPException(status_code=422, detail=str(e))
    if course is None:
        raise HTTPException(status_code=404, detail="코스를 찾을 수 없습니다.")
    return course
