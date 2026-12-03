"""아트런 주소: 제주 도형으로 그리는 GPS 아트 러닝 코스. 누구나 볼 수 있습니다. (서비스: 제주오름)

받아 넘기고 돌려주기만 합니다. 후보 고르기는 services/artrun.py 에 있습니다.
"""

from fastapi import APIRouter, HTTPException, Query

from schemas import ArtRun, ArtShapes
from services import artrun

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
