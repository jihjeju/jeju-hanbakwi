"""아트런 코스 미리 만들기: 구역마다 제주 도형을 길 위에 맞춰 후보 3개씩 → api/data/artrun.json

실행: .venv/Scripts/python.exe make_artrun.py   (몇 분 걸림 — 무료 길찾기 서버를 1초에 한 번만 부름)

순서
1) 구역 둘레의 걷는 길을 OpenStreetMap(Overpass)에서 받음 (한 번 받으면 .artrun_cache.json 에 저장)
2) 도형마다 크기 · 회전 · 위치를 바꿔 가며 놓아 보고, 길에 가장 가깝게 겹치는 자리를 고름 (인터넷 없이 계산)
3) 좋은 자리 몇 곳만 걷는 길찾기(OSRM)로 실제 길을 이음
4) 완성도(%) 높은 순 3개를 저장. 큰 차도 비율이 높은 후보는 뺌
"""

import json
import sys
import time
from pathlib import Path

import httpx

from services.artrun_math import BIG_ROADS, RoadIndex, big_road_pct, fit_score, place, road_fit, waypoints
from services.artrun_shapes import SHAPES
from services.course_math import path_length

OVERPASS_URL = "https://overpass-api.de/api/interpreter"
ROUTE_URL = "https://routing.openstreetmap.de/routed-foot/route/v1/foot/"
HEADERS = {"User-Agent": "jeju-oreum-course-builder/0.1 (learning project)"}
SOURCE = "길 © OpenStreetMap 기여자 (ODbL) · 길찾기 OSRM"

# 아트런 가능 구역: 길이 촘촘한 시내만 (중산간은 길이 듬성듬성해 도형이 뭉개짐)
ZONES = [
    {"key": "yeondong", "name": "제주시 연동·노형", "lat": 33.488, "lng": 126.49},
    {"key": "wondosim", "name": "제주시 원도심·이도", "lat": 33.504, "lng": 126.53},
    {"key": "seogwipo", "name": "서귀포 시내", "lat": 33.252, "lng": 126.56},
]
ROAD_RADIUS_M = 4500
# 사람이 달릴 수 있는 길 (고속 차도 motorway 는 뺌. trunk 등 큰길은 "차도 비율"을 재려고 받음)
WALKABLE = (
    "trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|"
    "unclassified|residential|living_street|service|pedestrian|footway|path|track|cycleway|steps"
)

SIZES_M = [1800, 2600, 3500]          # 도형의 긴 쪽 길이 (크게 그려야 길에 잘 맞음)
ROTATIONS = [-30, -15, 0, 15, 30]     # 거꾸로 서지 않게 조금만 돌림
OFFSETS_M = [-700, 0, 700]            # 구역 가운데에서 옮겨 보는 거리
ROUTE_TRIES = 5                       # 길찾기로 이어 볼 자리 수
KEEP = 3                              # 저장할 후보 수
MAX_BIG_ROAD_PCT = 40
MAX_POINTS = 200                      # 화면에 보낼 길 점 수 (파일 크기)

ROOT = Path(__file__).parent
CACHE = ROOT / ".artrun_cache.json"
OUT = ROOT / "data" / "artrun.json"
ROADS_OUT = ROOT / "data" / "artrun_roads.json"  # 내 위치 아트런(/artrun/near)이 쓰는 시내 걷는 길


def load_cache() -> dict:
    return json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}


def save_cache(cache: dict) -> None:
    CACHE.write_text(json.dumps(cache), "utf-8")


def fetch_roads(http: httpx.Client, zone: dict, cache: dict) -> list[dict]:
    key = f"roads:{zone['key']}"
    if key not in cache:
        q = (
            f'[out:json][timeout:120];way[highway~"^({WALKABLE})$"]'
            f"(around:{ROAD_RADIUS_M},{zone['lat']},{zone['lng']});out tags geom;"
        )
        res = http.post(OVERPASS_URL, data={"data": q}, timeout=180)
        res.raise_for_status()
        cache[key] = [
            {"tags": {"highway": e["tags"].get("highway", "")}, "geometry": e["geometry"]}
            for e in res.json()["elements"]
            if e.get("geometry")
        ]
        save_cache(cache)
        time.sleep(2)
    return cache[key]


def route(http: httpx.Client, points: list[list[float]], cache: dict) -> list[list[float]] | None:
    """[경도, 위도] 경유지를 걷는 길로 잇습니다. 못 이으면 None."""
    coords = ";".join(f"{lng:.5f},{lat:.5f}" for lng, lat in points)
    key = f"route:{coords}"
    if key in cache:
        return cache[key]
    params = {"overview": "full", "geometries": "geojson", "radiuses": ";".join(["100"] * len(points))}
    for attempt in range(3):
        try:
            res = http.get(ROUTE_URL + coords, params=params, timeout=60)
            break
        except httpx.HTTPError:
            time.sleep(3 * (attempt + 1))
    else:
        return None
    time.sleep(1)  # 무료 서버 예절: 1초에 한 번
    body = res.json() if res.headers.get("content-type", "").startswith("application/json") else {}
    found = body["routes"][0]["geometry"]["coordinates"] if body.get("code") == "Ok" and body.get("routes") else None
    cache[key] = found
    save_cache(cache)
    return found


def thin(path: list[list[float]], limit: int) -> list[list[float]]:
    if len(path) <= limit:
        return path
    k = (len(path) - 1) / (limit - 1)
    return [path[round(i * k)] for i in range(limit)]


def placements(shape: dict, zone: dict, roads: RoadIndex) -> list[tuple[float, dict]]:
    """놓아 볼 수 있는 모든 자리를 길에 붙는 정도로 줄 세움 (작을수록 좋음)"""
    out = []
    for size in SIZES_M:
        for rot in ROTATIONS:
            for dy in OFFSETS_M:
                for dx in OFFSETS_M:
                    lat = zone["lat"] + dy / 110_540
                    lng = zone["lng"] + dx / 92_950
                    target = place(shape["outline"], lat, lng, size, rot)
                    out.append((road_fit(target, roads, step_m=60), {"size": size, "rot": rot, "lat": lat, "lng": lng, "target": target}))
    out.sort(key=lambda x: x[0])
    return out


def distinct(ranked: list[tuple[float, dict]], count: int) -> list[dict]:
    """비슷한 자리(같은 크기 · 가운데 600m 안 · 회전 20도 안)는 하나만"""
    picked: list[dict] = []
    for _, p in ranked:
        same = any(
            q["size"] == p["size"] and abs(q["rot"] - p["rot"]) < 20
            and abs(q["lat"] - p["lat"]) * 110_540 < 600 and abs(q["lng"] - p["lng"]) * 92_950 < 600
            for q in picked
        )
        if not same:
            picked.append(p)
        if len(picked) == count:
            break
    return picked


def make_candidates(http, shape, zone, roads: RoadIndex, cache) -> list[dict]:
    found = []
    for p in distinct(placements(shape, zone, roads), ROUTE_TRIES):
        path = route(http, waypoints(p["target"]), cache)
        if not path or len(path) < 2:
            continue
        big = big_road_pct(path, roads)
        if big > MAX_BIG_ROAD_PCT:
            continue
        found.append({
            "score": fit_score(p["target"], path),
            "distance_m": round(path_length(path)),
            "big_road_pct": big,
            "start_lat": path[0][1],
            "start_lng": path[0][0],
            "path": [[round(x, 5), round(y, 5)] for x, y in thin(path, MAX_POINTS)],
            "target": [[round(x, 5), round(y, 5)] for x, y in p["target"]],
        })
    found.sort(key=lambda c: -c["score"])
    return [{"rank": i + 1} | c for i, c in enumerate(found[:KEEP])]


def save_roads(cache: dict) -> None:
    """받은 시내 걷는 길을 종류와 함께 저장.
    내 위치 아트런은 Overpass 를 부르지 않고 이것으로 (1) 길찾기 전에 도형 자리를 많이 골라 보고 (2) 차도 비율을 잼."""
    seen, ways = set(), []
    for zone in ZONES:
        for w in cache[f"roads:{zone['key']}"]:
            pts = tuple((round(g["lon"], 5), round(g["lat"], 5)) for g in w["geometry"])
            if len(pts) >= 2 and pts not in seen:
                seen.add(pts)
                ways.append([w["tags"]["highway"], [list(p) for p in pts]])
    areas = [{"lat": z["lat"], "lng": z["lng"], "radius_m": ROAD_RADIUS_M - 300} for z in ZONES]
    note = "[길 종류, [[경도, 위도], ...]]. make_artrun.py 가 받은 시내 3구역 길 — areas 밖은 모름"
    ROADS_OUT.write_text(json.dumps({"note": note, "areas": areas, "ways": ways}, ensure_ascii=False, separators=(",", ":")), "utf-8")


def main() -> None:
    cache = load_cache()
    runs: dict[str, list] = {}
    with httpx.Client(headers=HEADERS) as http:
        for zone in ZONES:
            roads = RoadIndex(fetch_roads(http, zone, cache))
            for shape in SHAPES:
                cands = make_candidates(http, shape, zone, roads, cache)
                runs[f"{shape['key']}:{zone['key']}"] = cands
                print(zone["key"], shape["key"], [(c["score"], c["distance_m"], c["big_road_pct"]) for c in cands], flush=True)
    OUT.parent.mkdir(exist_ok=True)
    data = {"made": time.strftime("%Y-%m-%d"), "source": SOURCE, "zones": ZONES, "runs": runs}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")
    save_roads(cache)
    print("저장:", OUT, sum(len(v) for v in runs.values()), "개 후보")


if __name__ == "__main__":
    if sys.argv[1:] == ["roads"]:  # 길 자료만 다시 저장 (인터넷 없이 캐시에서)
        save_roads(load_cache())
    else:
        main()
