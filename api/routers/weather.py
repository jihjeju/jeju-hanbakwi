"""오늘 달리기 날씨 주소. 누구나 볼 수 있습니다. (서비스: 제주오름)

받아 넘기고 돌려주기만 합니다. 날씨 받기·판단은 services/weather.py 에 있습니다.
"""

from fastapi import APIRouter, HTTPException, Query

from schemas import Weather
from services import weather
from services.artrun_live import in_jeju

router = APIRouter(tags=["날씨"])


@router.get("/weather", response_model=Weather)
def get_weather(
    lat: float = Query(ge=-90, le=90, description="위도 (코스 출발점)"),
    lng: float = Query(ge=-180, le=180, description="경도"),
):
    if not in_jeju(lat, lng):
        raise HTTPException(status_code=422, detail="제주도 안의 위치만 날씨를 알려 드려요.")
    try:
        return weather.get_weather(lat, lng)
    except weather.WeatherUnavailable:
        raise HTTPException(status_code=503, detail="날씨 정보를 잠시 가져올 수 없어요.")
