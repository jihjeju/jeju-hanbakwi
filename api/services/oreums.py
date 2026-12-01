"""오름 고르기 (일). 주소 파일(routers/oreums.py)은 이 함수만 부릅니다."""


def find_oreums(repo, q: str = "", has_course: bool = False) -> list[dict]:
    """오름 목록(이름순). has_course 면 러닝 코스가 지나는 오름만 남깁니다(검색 칸 추천용)."""
    oreums = repo.list_oreums(q=q)
    if not has_course:
        return oreums
    on_courses = {name for c in repo.list_courses() for name in c.get("via", [])}
    return [o for o in oreums if o["name"] in on_courses]
