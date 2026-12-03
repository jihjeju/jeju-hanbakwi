"""내 위치 아트런: 누를 때마다 도형 하나를 골라 내 위치에서 출발하는 코스를 바로 그립니다.

미리 만든 후보(artrun.py)와 달리 길찾기(OSRM)를 그때 부릅니다. 길 자료(Overpass)는 느리고 자주 멈춰서 부르지 않고,
- 길에 맞추기는 OSRM 이 경유지를 가까운 길에 붙여 주는 것에 맡기고(여러 번 놓아 보고 완성도 높은 것을 고름)
- 시내(미리 받아 둔 길 자료 data/artrun_roads.json 범위)에서는 길찾기 전에 도형 자리를 수백 개 놓아 보고
  길에 가장 잘 붙는 것만 길찾기로 이음 → 완성도가 크게 오름. 차도 비율도 이 자료로 잼.
- 그 밖(애월 등)에서는 자리를 아무렇게나 몇 번 놓아 보고, 차도 비율은 None(확인 안 됨).
"""

import json
import random
import re
from functools import lru_cache
from pathlib import Path

import httpx

from services.artrun_math import RoadIndex, anchored, big_road_pct, drop_spurs, fit_score, road_fit, waypoints
from services.artrun_shapes import SHAPES
from services.course_math import distance_m, estimate_kcal, estimate_minutes, path_length

ROUTE_URL = "https://routing.openstreetmap.de/routed-foot/route/v1/foot/"
HEADERS = {"User-Agent": "jeju-oreum-course-builder/0.1 (learning project)"}
SOURCE = "길 © OpenStreetMap 기여자 (ODbL) · 길찾기 OSRM"
ROADS_FILE = Path(__file__).parent.parent / "data" / "artrun_roads.json"

JEJU_BOX = (33.1, 33.6, 126.1, 127.0)  # 위도 남·북, 경도 서·동 — 제주도 밖은 받지 않음
# 시내는 크게 그릴수록 골목 하나하나의 어긋남이 그림 전체에서 작아져 완성도가 오름 (코스는 길어짐 — 사용자가 길어도 된다고 함)
# 길이 듬성듬성한 곳(애월 등)은 크게 그리면 밭·빈터를 지나 오히려 떨어져서 작게 (실측: 큰 쪽이 평균 15점 낮음)
SIZES_M = [2600, 3400, 4200]
SIZES_FAR_M = [1500, 2000, 2600]
ROTATIONS = [-30, -15, 0, 15, 30]
# 시내에서 길찾기 전에 길 자료로 견줘 보는 자리 수 — 120m 간격으로 대충, 위 FINE 개만 40m 간격으로 다시.
# 배포 서버는 이 컴퓨터보다 계산이 서너 배 느려서(160개면 20초 넘음) 줄임
PRESCORE = 80
FINE = 8
TRIES = 4  # 한 도형마다 놓아 보는 횟수 (한 번에 길찾기 한 번 — 몇 초). 함께 부르면 길찾기 서버가 막아서 하나씩
SHAPE_TRIES = 2  # 첫 도형으로 못 만들면 다른 도형으로 한 번 더
KEEP = 3
MAX_BIG_ROAD_PCT = 40
MAX_POINTS = 200


class RouteError(Exception):
    """길찾기 서버가 응답하지 않음 (주소에서 503)"""


def in_jeju(lat: float, lng: float) -> bool:
    s, n, w, e = JEJU_BOX
    return s <= lat <= n and w <= lng <= e


@lru_cache
def city_roads() -> tuple[RoadIndex, list[dict]]:
    """시내 걷는 길 색인과 그 자료가 덮는 범위(원 여러 개)"""
    if not ROADS_FILE.exists():
        return RoadIndex([]), []
    data = json.loads(ROADS_FILE.read_text("utf-8"))
    ways = [{"tags": {"highway": kind}, "geometry": [{"lon": x, "lat": y} for x, y in pts]} for kind, pts in data["ways"]]
    return RoadIndex(ways), data["areas"]


def _inside(lng: float, lat: float, areas: list[dict]) -> bool:
    return any(distance_m(lat, lng, a["lat"], a["lng"]) <= a["radius_m"] for a in areas)


def big_road_pct_known(path: list[list[float]], roads: RoadIndex, areas: list[dict]) -> int | None:
    """차도 비율 — 길 전체가 자료 범위 안일 때만, 아니면 None"""
    inside = areas and all(_inside(lng, lat, areas) for lng, lat in path[:: max(1, len(path) // 30)])
    return big_road_pct(path, roads) if inside else None


def _osrm_once(points: list[list[float]]) -> dict:
    coords = ";".join(f"{x:.5f},{y:.5f}" for x, y in points)
    # 경유지를 150m 안의 길에 붙임 (첫 점=내 위치도 같게: 좁게 잡으면 막다른 짧은 길에 붙어 길을 못 찾음)
    radiuses = ";".join(["150"] * len(points))
    try:
        res = httpx.get(ROUTE_URL + coords, params={"overview": "full", "geometries": "geojson", "radiuses": radiuses},
                        headers=HEADERS, timeout=15)
    except httpx.HTTPError as e:
        raise RouteError from e
    if res.status_code >= 500 or res.status_code == 429:
        raise RouteError
    return res.json() if res.headers.get("content-type", "").startswith("application/json") else {}


def osrm_route(points: list[list[float]], drops: int = 3) -> list[list[float]] | None:
    """[경도, 위도] 경유지를 걷는 길로 잇기. 길이 없으면 None, 서버가 응답하지 않으면 RouteError.
    150m 안에 길이 없는 경유지(바다 · 큰 공터 등)는 서버가 알려 주는 번호로 빼고 다시 부름(내 위치는 빼지 않음)."""
    points = list(points)
    for _ in range(drops + 1):
        body = _osrm_once(points)
        if body.get("code") == "Ok" and body.get("routes"):
            return body["routes"][0]["geometry"]["coordinates"]
        m = re.search(r"coordinate (\d+)", body.get("message", ""))
        if body.get("code") != "NoSegment" or not m or int(m.group(1)) in (0, len(points) - 1):
            return None
        del points[int(m.group(1))]
    return None


def _thin(path: list[list[float]], limit: int) -> list[list[float]]:
    if len(path) <= limit:
        return path
    k = (len(path) - 1) / (limit - 1)
    return [path[round(i * k)] for i in range(limit)]


def _targets(shape: dict, lat: float, lng: float, rng: random.Random, roads: RoadIndex, city: bool) -> list[list[list[float]]]:
    """길찾기로 이어 볼 도형 자리 TRIES 개.
    시내(city)면 PRESCORE 개를 놓아 보고 길에 가장 가깝게 붙는 것부터, 아니면 아무렇게나."""
    def one():
        k = rng.randrange(len(shape["outline"]) - 1)  # 내 위치가 될 도형 위의 점
        return anchored(shape["outline"], lat, lng, rng.choice(SIZES_M if city else SIZES_FAR_M), rng.choice(ROTATIONS) + rng.uniform(-5, 5), k)

    if not city:
        return [one() for _ in range(TRIES)]
    rough = sorted((one() for _ in range(PRESCORE)), key=lambda t: road_fit(t, roads, step_m=120))[:FINE]
    return sorted(rough, key=lambda t: road_fit(t, roads, step_m=40))[:TRIES]


def _try_shape(shape: dict, lat: float, lng: float, rng: random.Random, route) -> tuple[list[dict], int]:
    """한 도형을 TRIES 자리에 놓고 길찾기로 이어 봄 → (후보들, 길찾기 서버 실패 수)"""
    roads, areas = city_roads()
    found, failures = [], 0
    for target in _targets(shape, lat, lng, rng, roads, bool(areas) and _inside(lng, lat, areas)):
        try:
            path = route(waypoints(target))
        except RouteError:
            failures += 1
            continue
        if not path or len(path) < 2:
            continue
        path = drop_spurs(path)
        big = big_road_pct_known(path, roads, areas)
        if big is not None and big > MAX_BIG_ROAD_PCT:
            continue
        dist = round(path_length(path))
        found.append({
            "score": fit_score(target, path),
            "distance_m": dist,
            "big_road_pct": big,
            "minutes": estimate_minutes(dist, 0),
            "kcal": estimate_kcal(dist),
            "start_lat": path[0][1],
            "start_lng": path[0][0],
            "path": [[round(x, 5), round(y, 5)] for x, y in _thin(path, MAX_POINTS)],
            "target": [[round(x, 5), round(y, 5)] for x, y in target],
        })
    return found, failures


def near_artrun(lat: float, lng: float, exclude: str = "", rng: random.Random | None = None, route=None) -> dict:
    """내 위치(lat, lng)에서 출발하는 아무 도형 아트런. route 는 테스트에서 가짜 길찾기를 넣으려고 받음.
    한 도형으로 후보를 하나도 못 만들면(차도가 많거나 길이 안 이어짐) 다른 도형으로 한 번 더 해 봄."""
    rng = rng or random.Random()
    route = route or osrm_route
    pool = [s for s in SHAPES if s["key"] != exclude] or list(SHAPES)
    rng.shuffle(pool)
    shape, found, failures = pool[0], [], 0
    for shape in pool[:SHAPE_TRIES]:
        found, failures = _try_shape(shape, lat, lng, rng, route)
        if found or failures == TRIES:
            break
    if failures == TRIES:
        raise RouteError
    found.sort(key=lambda c: -c["score"])
    cands = [{"rank": i + 1} | c for i, c in enumerate(found[:KEEP])]
    zone = {"key": "near", "name": "내 위치", "lat": round(lat, 4), "lng": round(lng, 4)}
    return {"shape": shape, "zone": zone, "candidates": cands, "source": SOURCE}
