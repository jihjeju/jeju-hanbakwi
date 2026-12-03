"""출발점 근처 편의시설 주소: 주차장 · 화장실 · 버스 정류장. 누구나 볼 수 있습니다. (서비스: 제주오름)

받아 넘기고 돌려주기만 합니다. 찾기는 services/nearby.py 에 있습니다.
"""

from fastapi import APIRouter, HTTPException, Query

from schemas import Nearby
from services import nearby
from services.artrun_live import in_jeju

router = APIRouter(tags=["출발점 근처"])


@router.get("/nearby", response_model=Nearby)
def get_nearby(
    lat: float = Query(ge=-90, le=90, description="위도 (코스 출발점)"),
    lng: float = Query(ge=-180, le=180, description="경도"),
):
    if not in_jeju(lat, lng):
        raise HTTPException(status_code=422, detail="제주도 안의 위치만 찾아 드려요.")
    return nearby.find_nearby(lat, lng)
