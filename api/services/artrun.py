"""아트런: 미리 만든 후보(api/data/artrun.json)에서 도형 · 구역에 맞는 코스 후보를 꺼냅니다.

후보는 make_artrun.py 가 길(OSM)과 길찾기(OSRM)로 미리 계산합니다. 요청마다 무료 서버를 부르지 않기 위해서입니다.
"""

import json
import random
from functools import lru_cache
from pathlib import Path

from services.artrun_shapes import SHAPES, find_shape
from services.course_math import estimate_kcal, estimate_minutes

DATA = Path(__file__).parent.parent / "data" / "artrun.json"
SOURCE = "길 © OpenStreetMap 기여자 (ODbL) · 길찾기 OSRM"


@lru_cache
def load() -> dict:
    if not DATA.exists():
        return {"zones": [], "runs": {}, "source": SOURCE}
    return json.loads(DATA.read_text("utf-8"))


class NotFound(Exception):
    """모르는 도형 · 구역 · 단어 (주소에서 404 로 바꿈)"""


def shapes_and_zones(data: dict | None = None) -> dict:
    data = data or load()
    return {"shapes": SHAPES, "zones": data["zones"]}


def _zone(data: dict, key: str | None) -> dict:
    if not data["zones"]:
        raise NotFound("아트런 구역이 아직 없습니다.")
    if not key:
        return data["zones"][0]
    for z in data["zones"]:
        if z["key"] == key:
            return z
    raise NotFound("아트런 구역을 찾을 수 없습니다.")


def _result(data: dict, shape: dict, zone: dict) -> dict:
    cands = [
        c | {"minutes": estimate_minutes(c["distance_m"], 0), "kcal": estimate_kcal(c["distance_m"])}
        for c in data["runs"].get(f"{shape['key']}:{zone['key']}", [])
    ]
    return {"shape": shape, "zone": zone, "candidates": cands, "source": data.get("source", SOURCE)}


def artrun(shape_key: str = "", word: str = "", zone_key: str | None = None, data: dict | None = None) -> dict:
    """도형 key 또는 단어로 고른 도형의 후보"""
    data = data or load()
    zone = _zone(data, zone_key)
    if shape_key:
        shape = next((s for s in SHAPES if s["key"] == shape_key), None)
        if shape is None:
            raise NotFound("도형을 찾을 수 없습니다.")
    else:
        shape = find_shape(word)
        if shape is None:
            names = " · ".join(s["name"] for s in SHAPES)
            raise NotFound(f"'{word}' 에 맞는 도형이 없어요. 이런 단어를 써 보세요: {names}")
    return _result(data, shape, zone)


def random_artrun(zone_key: str | None = None, exclude: str = "", data: dict | None = None,
                  rng: random.Random | None = None) -> dict:
    """"코스 생성하기": 후보가 있는 도형 · 구역 중 아무거나 (exclude 도형은 빼고)"""
    data = data or load()
    rng = rng or random.Random()
    zones = [_zone(data, zone_key)] if zone_key else data["zones"]
    pairs = [
        (s, z) for z in zones for s in SHAPES
        if s["key"] != exclude and data["runs"].get(f"{s['key']}:{z['key']}")
    ]
    if not pairs:
        raise NotFound("만들 수 있는 아트런 코스가 없습니다.")
    shape, zone = rng.choice(pairs)
    return _result(data, shape, zone)
