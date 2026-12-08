"""러닝 코스 고르기·정렬 (일). 주소 파일(routers/courses.py)은 이 함수만 부릅니다.

코스는 수백 개라 DB 에서 한 번에 받아 여기서 거르고 정렬합니다.
(거리 계산이 들어간 "가까운 순"을 DB 질의만으로 하기 어렵기 때문)
"""

from constants import CITY_HALL
from services.access import course_access
from services.course_math import (
    climb_stats,
    difficulty,
    distance_m,
    estimate_kcal,
    estimate_minutes,
    in_band,
    out_and_back,
    path_length,
    reverse_course,
    shape_of,
)
from services.paging import start_of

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


def via_oreum_rows(course: dict, index: dict[str, list[dict]]) -> list[dict]:
    """코스가 지나는 오름(DB 한 줄)들. 같은 이름이 여럿이면 출발점에서 가장 가까운 것(10km 안), 못 찾은 이름은 뺌.
    코스의 via_oreums 와 오름 도장 지도(GET /oreums/points)가 같은 오름을 가리키도록 이 함수 하나로 정합니다."""
    rows = []
    for name in course.get("via", []):
        candidates = index.get(name, [])
        if not candidates:
            continue
        best = min(candidates, key=lambda o: distance_m(course["start_lat"], course["start_lng"], o["lat"], o["lng"]))
        if distance_m(course["start_lat"], course["start_lng"], best["lat"], best["lng"]) <= VIA_NEAR_M:
            rows.append(best)
    return rows


def with_via_oreums(course: dict, index: dict[str, list[dict]]) -> dict:
    """지나는 오름 이름(via)마다 위치를 붙입니다."""
    points = [{"name": o["name"], "lat": o["lat"], "lng": o["lng"]} for o in via_oreum_rows(course, index)]
    return course | {"via_oreums": points}


def climb_per_km(course: dict) -> float:
    return course["ascent_m"] / max(course["distance_m"] / 1000, 0.1)


def sort_courses(found: list[dict], sort: str, has_position: bool, fav: list[int] | None = None) -> list[dict]:
    """고른 정렬로 줄 세운 뒤, 즐겨찾기(fav) 코스를 맨 위로 올립니다.
    두 묶음 각각 안에서는 정렬 순서가 그대로입니다(sorted 는 같은 값끼리 순서를 지키는 '안정 정렬')."""
    if sort == "near" and has_position:
        key = lambda c: (c["away_m"], c["id"])  # noqa: E731
    elif sort == "short":
        key = lambda c: (c["distance_m"], c["id"])  # noqa: E731
    elif sort == "long":
        key = lambda c: (-c["distance_m"], c["id"])  # noqa: E731
    elif sort == "no":
        key = lambda c: (c["no"], c["id"])  # noqa: E731
    elif sort == "name":
        # 한글 글자는 유니코드 순서가 곧 가나다 순입니다.
        key = lambda c: (c["name"], c["no"])  # noqa: E731
    elif sort == "rating":
        # 평균 높은 것 → 후기 많은 것 → 번호 순. 후기 없는 코스는 맨 뒤.
        key = lambda c: (c["rating_avg"] is None, -(c["rating_avg"] or 0), -c["review_count"], c["no"])  # noqa: E731
    else:  # easy, 또는 위치 없는 near
        key = lambda c: (climb_per_km(c), c["id"])  # noqa: E731
    ordered = sorted(found, key=key)
    if not fav:
        return ordered
    pinned = set(fav)
    return sorted(ordered, key=lambda c: c["id"] not in pinned)


def safe_review_stats(repo) -> dict[int, dict]:
    """후기 평균·개수. 후기 표(008 마이그레이션)를 아직 만들지 않은 DB 에서도 코스 목록은 보이도록,
    읽지 못하면 "후기 없음"으로 둡니다."""
    try:
        return repo.review_stats()
    except Exception:
        return {}


def with_stats(course: dict, stats: dict[int, dict]) -> dict:
    """후기 평균 별점·후기 수를 붙입니다(후기 없으면 None · 0)."""
    s = stats.get(course["id"], {})
    return course | {"rating_avg": s.get("rating_avg"), "review_count": s.get("review_count", 0)}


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
    cursor: str | None = None,
    ids: list[int] | None = None,
    access: list[str] | None = None,
    fav: list[int] | None = None,
) -> dict:
    has_position = lat is not None and lng is not None
    found = []
    courses = repo.list_courses()
    numbers = course_numbers(courses)
    stats = safe_review_stats(repo)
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
        row = with_stats(with_numbers(c, lat, lng) | {"no": numbers[c["id"]]}, stats)
        if access and row["access"] not in access:
            continue
        found.append(row)

    found = sort_courses(found, sort, has_position, fav)

    # 지나는 오름 위치는 돌려줄 코스에만 붙입니다(오름 목록은 한 번만 읽음).
    # 커서로 나눠 받기: 같은 조건이면 정렬 순서가 늘 같아서, cursor(=앞에서 받은 개수) 자리부터 이어 주면
    # 겹치거나 빠지는 코스가 없습니다. 끝이면 next_cursor 는 None.
    start = start_of(cursor)
    page = found[start : start + size]
    next_cursor = str(start + size) if start + size < len(found) else None
    index = oreum_index(repo)
    items = [with_via_oreums(c, index) for c in page]
    return {"items": items, "total": len(found), "next_cursor": next_cursor, "source": COURSE_SOURCE}


# 짧게 줄인 코스(왕복)의 후보 km. 원래 거리의 SHORT_MAX_RATIO 보다 짧은 것만 (거의 같은 길이는 줄인 뜻이 없어서)
SHORT_KMS = (1, 2, 3, 5, 7, 10)
SHORT_MAX_RATIO = 0.85


class ShortTooLong(ValueError):
    """고른 km 가 원래 코스와 거의 같거나 더 김"""


def short_version(course: dict, km: int) -> dict:
    """코스를 km 만큼의 왕복으로 줄인 값들. 두 방향 중 오르막이 적은 쪽(같으면 원래 방향)."""
    forward = out_and_back(course["path"], course["profile"], km * 1000)
    backward = out_and_back(*reverse_course(course["path"], course["profile"]), km * 1000)
    best = None
    for path, profile in (forward, backward):
        ascent, max_grade = climb_stats(profile)
        if best is None or ascent < best["ascent_m"]:
            dist = round(path_length(path))
            best = {
                "path": path, "profile": profile, "shape": shape_of(path),
                "distance_m": dist, "ascent_m": ascent, "max_grade": max_grade,
                "difficulty": difficulty(dist, ascent, max_grade),
            }
    return best


def short_options(course: dict) -> list[dict]:
    """코스 상세에 붙일 '짧게 달리기' 후보들 (길 자료는 빼고 숫자만)"""
    out = []
    for km in SHORT_KMS:
        if km * 1000 >= course["distance_m"] * SHORT_MAX_RATIO:
            break
        v = short_version(course, km)
        out.append({
            "km": km, "distance_m": v["distance_m"], "ascent_m": v["ascent_m"], "max_grade": v["max_grade"],
            "difficulty": v["difficulty"], "minutes": estimate_minutes(v["distance_m"], v["ascent_m"]),
            "kcal": estimate_kcal(v["distance_m"]),
        })
    return out


def get_course(repo, course_id: int, lat: float | None = None, lng: float | None = None) -> dict | None:
    course = repo.get_course(course_id)
    if course is None:
        return None
    no = course_numbers(repo.list_courses()).get(course_id, 0)  # 번호는 전체 코스 중 순서라 목록을 함께 읽음
    row = with_stats(with_numbers(course, lat, lng) | {"no": no}, safe_review_stats(repo))
    row = row | {"short_km": None, "short_options": short_options(course)}
    return with_via_oreums(row, oreum_index(repo))


def get_short_course(repo, course_id: int, km: int, lat: float | None = None, lng: float | None = None) -> dict | None:
    """줄인 코스 하나. id·이름·출입·사진 등은 원래 코스 그대로, 길과 길에서 나오는 숫자만 바꿉니다."""
    course = repo.get_course(course_id)
    if course is None:
        return None
    if km * 1000 >= course["distance_m"] * SHORT_MAX_RATIO:
        raise ShortTooLong("원래 코스보다 짧은 거리를 골라 주세요.")
    no = course_numbers(repo.list_courses()).get(course_id, 0)
    short = course | short_version(course, km)
    row = with_stats(with_numbers(short, lat, lng) | {"no": no}, safe_review_stats(repo))
    row = row | {"short_km": km, "short_options": []}
    return with_via_oreums(row, oreum_index(repo))
