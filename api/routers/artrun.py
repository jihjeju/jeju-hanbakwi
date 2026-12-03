"""아트런 주소: 제주 도형으로 그리는 GPS 아트 러닝 코스. 누구나 볼 수 있습니다. (서비스: 제주오름)

받아 넘기고 돌려주기만 합니다. 후보 고르기는 services/artrun.py 에 있습니다.
"""

from fastapi import APIRouter, HTTPException, Query

from schemas import ArtRun, ArtShapes
from services import artrun, artrun_live

router = APIRouter(tags=["아트런"])


@router.get("/artrun/shapes", response_model=ArtShapes)
def list_shapes():
    return artrun.shapes_and_zones()


@router.get("/artrun/random", response_model=ArtRun)
def random_run(
    zone: str = Query(default="", max_length=30),
    exclude: str = Query(default="", max_length=30, description="이 도형은 빼고 (다시 생성)"),
):
    try:
        return artrun.random_artrun(zone or None, exclude)
    except artrun.NotFound as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/artrun", response_model=ArtRun)
def get_run(
    shape: str = Query(default="", max_length=30),
    word: str = Query(default="", max_length=20, description="단어 (예: 감귤)"),
    zone: str = Query(default="", max_length=30),
):
    if not shape and not word.strip():
        raise HTTPException(status_code=422, detail="shape 또는 word 중 하나를 넣어 주세요.")
    try:
        return artrun.artrun(shape, word, zone or None)
    except artrun.NotFound as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/artrun/near", response_model=ArtRun)
def near_run(
    lat: float = Query(ge=-90, le=90, description="내 위치 위도"),
    lng: float = Query(ge=-180, le=180, description="내 위치 경도"),
    exclude: str = Query(default="", max_length=30, description="이 도형은 빼고 (다시 만들기)"),
):
    if not artrun_live.in_jeju(lat, lng):
        raise HTTPException(status_code=422, detail="내 위치가 제주도 안일 때만 만들 수 있어요.")
    try:
        return artrun_live.near_artrun(lat, lng, exclude)
    except artrun_live.RouteError:
        raise HTTPException(status_code=503, detail="길찾기 서버가 응답하지 않아요. 잠시 후 다시 눌러 주세요.")
