"""오름 고르기 (일). 주소 파일(routers/oreums.py)은 이 함수들만 부릅니다."""

from services.courses import oreum_index, via_oreum_rows


def find_oreums(repo, q: str = "", has_course: bool = False) -> list[dict]:
    """오름 목록(이름순). has_course 면 러닝 코스가 지나는 오름만 남깁니다(검색 칸 추천용)."""
    oreums = repo.list_oreums(q=q)
    if not has_course:
        return oreums
    on_courses = {name for c in repo.list_courses() for name in c.get("via", [])}
    return [o for o in oreums if o["name"] in on_courses]


def stamp_points(repo) -> list[dict]:
    """오름 도장 지도용: 러닝 코스가 실제로 지나는 오름의 번호·이름·위치(이름순, 같은 오름은 한 번).
    이름만 보는 has_course 와 달리, 같은 이름의 먼 오름은 넣지 않습니다(진행 "N개 중 M개"의 N 이 부풀지 않게)."""
    index = oreum_index(repo)
    found: dict[int, dict] = {}
    for course in repo.list_courses():
        for o in via_oreum_rows(course, index):
            found[o["id"]] = {"id": o["id"], "name": o["name"], "lat": o["lat"], "lng": o["lng"]}
    return sorted(found.values(), key=lambda o: (o["name"], o["id"]))
