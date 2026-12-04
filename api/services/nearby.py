"""코스 출발점 근처 편의시설: 주차장 · 화장실 · 버스 정류장 찾기 (일).

자료는 make_facilities.py 가 OpenStreetMap 에서 제주 전체를 한 번 받아 만든 api/data/jeju_facilities.json 입니다.
요청 때마다 Overpass(OSM 검색 서버)를 부르면 몇 초~몇십 초 걸리고 자주 멈춰서,
서버와 함께 배포되는 파일을 읽어 메모리에서 찾습니다(이 파일이 곧 캐시). 파일이 없으면 빈 목록 → 화면이 죽지 않음.

OSM 표시는 사람이 올린 것이라 빠지거나 틀릴 수 있습니다. 화면에 출처를 꼭 보여 줍니다.
"""

import json
import re
from functools import lru_cache
from pathlib import Path

from services.course_math import distance_m

RADIUS_M = 1000  # 출발점에서 이만큼 안 (걸어서 10분 남짓)
PER_KIND = 3     # 종류마다 가까운 몇 곳까지
SOURCE = "© OpenStreetMap 기여자 (ODbL)"
DEFAULT_NAMES = {"parking": "주차장", "toilet": "화장실", "bus_stop": "버스 정류장"}
CLOSED = {"private", "no", "customers"}  # 개인·손님 전용은 달리러 온 사람이 못 씀
HANGUL = re.compile("[가-힣]")

FILE = Path(__file__).parent.parent / "data" / "jeju_facilities.json"

Row = tuple[str, str, float, float]  # (kind, name, lat, lng)


def kind_of(tags: dict) -> str | None:
    """OSM 태그 → 종류. 우리가 쓰지 않는 것이면 None."""
    if tags.get("access") in CLOSED:
        return None
    if tags.get("amenity") == "parking":
        return "parking"
    if tags.get("amenity") == "toilets":
        return "toilet"
    if tags.get("highway") == "bus_stop":
        return "bus_stop"
    return None


def parse_elements(elements: list[dict]) -> list[Row]:
    """Overpass 응답의 elements → [(kind, name, lat, lng)]. 넓은 땅(way)·묶음(relation)은 가운데 점(center)을 씀."""
    rows: list[Row] = []
    for e in elements:
        kind = kind_of(e.get("tags") or {})
        point = e if "lat" in e else e.get("center")
        if kind is None or not point:
            continue
        tags = e["tags"]
        # 한글 이름을 먼저. 영어로만 적힌 정류장은 대개 바로 옆에 한글 이름 쌍둥이가 있어 뺌(제주 4,415곳 중 52곳)
        name = next((n.strip() for n in (tags.get("name:ko"), tags.get("name")) if n and HANGUL.search(n)), "")
        if not name and kind == "bus_stop" and (tags.get("name:ko") or tags.get("name")):
            continue
        rows.append((kind, name or DEFAULT_NAMES[kind], round(point["lat"], 6), round(point["lon"], 6)))
    return rows


@lru_cache
def facility_table() -> tuple[Row, ...]:
    """jeju_facilities.json 을 한 번만 읽어 둠. 파일이 없거나 깨졌으면 빈 표."""
    try:
        return tuple(tuple(r) for r in json.loads(FILE.read_text("utf-8")))
    except (OSError, ValueError):
        return ()


def find_nearby(lat: float, lng: float, table: tuple[Row, ...] | list[Row] | None = None) -> dict:
    """(lat, lng) 에서 RADIUS_M 안의 시설. 종류마다 가까운 PER_KIND 곳, 전체는 가까운 순 (docs/api.md 의 GET /nearby)."""
    rows = facility_table() if table is None else table
    # 하버사인은 느리니 먼저 대충 네모(약 ±1.1km)로 거름
    box = RADIUS_M / 90_000
    near = []
    for kind, name, plat, plng in rows:
        if abs(plat - lat) > box or abs(plng - lng) > box * 1.2:
            continue
        d = distance_m(lat, lng, plat, plng)
        if d <= RADIUS_M:
            near.append({"kind": kind, "name": name, "lat": plat, "lng": plng, "distance_m": round(d)})
    near.sort(key=lambda p: p["distance_m"])

    picked, count, seen_stops = [], {k: 0 for k in DEFAULT_NAMES}, set()
    for p in near:
        if p["kind"] == "bus_stop":
            # 길 양쪽 정류장은 이름이 같음 → 가까운 하나만
            if p["name"] in seen_stops:
                continue
            seen_stops.add(p["name"])
        if count[p["kind"]] < PER_KIND:
            count[p["kind"]] += 1
            picked.append(p)
    return {"items": picked, "radius_m": RADIUS_M, "source": SOURCE}
