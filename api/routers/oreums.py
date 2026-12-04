"""오름 주소: 목록(이름 검색), 한 곳. 누구나 볼 수 있습니다. (주제: 오름 368 도장깨기)

받아 넘기고 돌려주기만 합니다. DB 질의는 repo.py 에 있습니다.
"""

from fastapi import APIRouter, Depends, HTTPException, Query

from repo import get_repo
from schemas import Oreum, OreumList, OreumPointList
from services.oreums import find_oreums, stamp_points

router = APIRouter(tags=["오름"])

# OpenStreetMap 자료는 ODbL 라이선스라서 출처를 늘 함께 돌려줍니다(화면이 그대로 보여 줌).
OREUM_SOURCE = "© OpenStreetMap 기여자 (ODbL)"


@router.get("/oreums", response_model=OreumList)
def list_oreums(
    q: str = Query(default="", max_length=30, description="이름 일부 (예: 다랑쉬)"),
    has_course: bool = Query(default=False, description="true 면 러닝 코스가 지나는 오름만"),
    repo=Depends(get_repo),
):
    items = find_oreums(repo, q=q.strip(), has_course=has_course)
    return {"items": items, "total": len(items), "source": OREUM_SOURCE}


# /oreums/{oreum_id} 보다 먼저 둬야 "points" 가 오름 번호로 읽히지 않습니다.
@router.get("/oreums/points", response_model=OreumPointList)
def list_oreum_points(repo=Depends(get_repo)):
    items = stamp_points(repo)
    return {"items": items, "total": len(items), "source": OREUM_SOURCE}


@router.get("/oreums/{oreum_id}", response_model=Oreum)
def get_oreum(oreum_id: int, repo=Depends(get_repo)):
    oreum = repo.get_oreum(oreum_id)
    if oreum is None:
        raise HTTPException(status_code=404, detail="오름을 찾을 수 없습니다.")
    return oreum
