"""러닝 코스 고르기·정렬 (일). 주소 파일(routers/courses.py)은 이 함수만 부릅니다.

코스는 수백 개라 DB 에서 한 번에 받아 여기서 거르고 정렬합니다.
(거리 계산이 들어간 "가까운 순"을 DB 질의만으로 하기 어렵기 때문)
"""

from constants import CITY_HALL
from services.access import course_access
from services.course_math import distance_m, estimate_kcal, estimate_minutes, in_band

COURSE_SOURCE = "길 © OpenStreetMap 기여자 (ODbL) · 높이 AWS Terrain Tiles(Mapzen)"


def course_numbers(courses: list[dict]) -> dict[int, int]:
    """코스 id → 고유 번호. 제주시청에서 출발점까지 가까운 순으로 1번부터 (같은 거리면 id 작은 쪽이 앞).
    거르기·정렬·내 위치와 상관없이 늘 같은 번호라서, 화면의 번호 표지가 바뀌지 않습니다."""
    lat0, lng0 = CITY_HALL
    ordered = sorted(courses, key=lambda c: (distance_m(lat0, lng0, c["start_lat"], c["start_lng"]), c["id"]))
    return {c["id"]: i for i, c in enumerate(ordered, start=1)}


def with_numbers(course: dict, lat: float | None = None, lng: float | None = None) -> dict:
    """DB 한 줄에 예상 시간·칼로리·(위치를 주면) 출발점까지 거리를 붙입니다."""
    out = dict(course) | course_access(course)
    # DB 에서 붙여 온 중심 오름의 사진 칸을 코스 칸으로 펼칩니다.
    oreum = out.pop("oreum", None) or {}
    for key in ("image_url", "image_credit", "image_source_url"):
        out[key] = oreum.get(key)
    out["minutes"] = estimate_minutes(course["distance_m"], course["ascent_m"])
    out["kcal"] = estimate_kcal(course["distance_m"])
    out["away_m"] = None
    if lat is not None and lng is not None:
        out["away_m"] = round(distance_m(lat, lng, course["start_lat"], course["start_lng"]))
    return out


VIA_NEAR_M = 10_000  # 같은 이름 오름 중 출발점에서 이 거리 안의 것만


def oreum_index(repo) -> dict[str, list[dict]]:
    """오름 이름 → 그 이름의 오름들(이름이 같은 오름이 여러 곳 있음, 예: 알오름)"""
    index: dict[str, list[dict]] = {}
    for o in repo.list_oreums():
        index.setdefault(o["name"], []).append(o)
    return index


def with_via_oreums(course: dict, index: dict[str, list[dict]]) -> dict:
    """지나는 오름 이름(via)마다 위치를 붙입니다. 같은 이름이 여럿이면 출발점에서 가장 가까운 것."""
    points = []
    for name in course.get("via", []):
        candidates = index.get(name, [])
        if not candidates:
            continue
        best = min(candidates, key=lambda o: distance_m(course["start_lat"], course["start_lng"], o["lat"], o["lng"]))
        if distance_m(course["start_lat"], course["start_lng"], best["lat"], best["lng"]) <= VIA_NEAR_M:
            points.append({"name": name, "lat": best["lat"], "lng": best["lng"]})
    return course | {"via_oreums": points}


def climb_per_km(course: dict) -> float:
    return course["ascent_m"] / max(course["distance_m"] / 1000, 0.1)


def find_courses(
    repo,
    band: str = "",
    difficulty: str = "",
    oreum_id: int | None = None,
    q: str = "",
    lat: float | None = None,
    lng: float | None = None,
    sort: str = "near",
    size: int = 30,
    ids: list[int] | None = None,
    access: list[str] | None = None,
) -> dict:
    has_position = lat is not None and lng is not None
    found = []
    courses = repo.list_courses()
    numbers = course_numbers(courses)
    wanted = set(ids) if ids else None  # 내 코스(즐겨찾기·뛰어본 코스)만 받을 때
    for c in courses:
        if wanted is not None and c["id"] not in wanted:
            continue
        if not in_band(c["distance_m"], band):
            continue
        if difficulty and c["difficulty"] != difficulty:
            continue
        if oreum_id is not None and c["oreum_id"] != oreum_id:
            continue
        if q and q not in c["name"] and not any(q in v for v in c["via"]):
            continue
        row = with_numbers(c, lat, lng) | {"no": numbers[c["id"]]}
        if access and row["access"] not in access:
            continue
        found.append(row)

    if sort == "near" and has_position:
        found.sort(key=lambda c: (c["away_m"], c["id"]))
    elif sort == "short":
        found.sort(key=lambda c: (c["distance_m"], c["id"]))
    elif sort == "long":
        found.sort(key=lambda c: (-c["distance_m"], c["id"]))
    else:  # easy, 또는 위치 없는 near
        found.sort(key=lambda c: (climb_per_km(c), c["id"]))

    # 지나는 오름 위치는 돌려줄 코스에만 붙입니다(오름 목록은 한 번만 읽음).
    index = oreum_index(repo)
    items = [with_via_oreums(c, index) for c in found[:size]]
    return {"items": items, "total": len(found), "source": COURSE_SOURCE}


def get_course(repo, course_id: int, lat: float | None = None, lng: float | None = None) -> dict | None:
    course = repo.get_course(course_id)
    if course is None:
        return None
    no = course_numbers(repo.list_courses()).get(course_id, 0)  # 번호는 전체 코스 중 순서라 목록을 함께 읽음
    return with_via_oreums(with_numbers(course, lat, lng) | {"no": no}, oreum_index(repo))
