"""오름 러닝 코스 만들기 → supabase/seed_courses.sql 로 저장합니다.

실행(api 폴더에서, 로컬 DB 에 오름 자료가 있어야 함):
    python sync_courses.py               # 모든 오름 (10~20분 걸립니다)
    python sync_courses.py --limit 10    # 시험 삼아 10곳만

하는 일
  1. DB 의 오름마다 "둘레 코스": 오름 둘레 600m 거리의 네 점(북·동·남·서)을 걷는 길로 이어 한 바퀴.
  2. 가까운 오름 셋(서로 2.5km 안)을 잇는 "잇기 코스".
  3. 길 위 100m 마다 높이를 물어 오르막 합계·가장 가파른 경사·난이도를 계산.

쓰는 외부 자료 (둘 다 열쇠가 필요 없고, 이 스크립트에서만 부릅니다. 화면은 부르지 않습니다)
  - 길: FOSSGIS 길찾기 서버(OpenStreetMap 걷는 길). 무료 서버라 1초에 한 번만 부릅니다.
  - 높이: AWS 공개 지형 타일(Terrarium, Mapzen) — 받은 그림은 .terrain/ 에 두고 다시 씁니다.
같은 길찾기 결과는 .course_cache.json 에 저장해 두어, 다시 실행하면 이어서 합니다.
"""

import argparse
import json
import math
import time
from pathlib import Path

import httpx

from repo import get_repo
from services.course_math import (
    circle_points,
    climb_stats,
    difficulty,
    distance_m,
    path_length,
    resample,
)

ROUTE_URL = "https://routing.openstreetmap.de/routed-foot/route/v1/foot/"
# 무료 서버에 누가 부르는지 알리는 이름(개인 정보는 넣지 않습니다)
HEADERS = {"User-Agent": "jeju-oreum-course-builder/0.1 (learning project)"}

LOOP_RADIUS_M = 600       # 둘레 코스: 오름 중심에서 경유지까지 거리
SNAP_LIMIT_M = 400        # 경유지에서 이만큼 안에 걷는 길이 없으면 코스를 만들지 않음(한라산 안쪽 봉우리 등)
LINK_NEAR_M = 2500        # 잇기 코스: 이 거리 안의 오름끼리만
PROFILE_STEP_M = 100      # 높이를 물어보는 간격

ROOT = Path(__file__).parent
CACHE = ROOT / ".course_cache.json"
OUT = ROOT.parent / "supabase" / "seed_courses.sql"


def load_cache() -> dict:
    return json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}


def route(http: httpx.Client, points: list[tuple[float, float]], cache: dict) -> dict | None:
    """경유지 (위도, 경도) 목록을 걷는 길로 잇습니다. 못 이으면 None."""
    coords = ";".join(f"{lng:.6f},{lat:.6f}" for lat, lng in points)
    if coords in cache:
        return cache[coords]
    params = {
        "overview": "simplified",
        "geometries": "geojson",
        "radiuses": ";".join([str(SNAP_LIMIT_M)] * len(points)),
    }
    for attempt in range(3):
        try:
            res = http.get(ROUTE_URL + coords, params=params, timeout=30)
            break
        except httpx.HTTPError:
            time.sleep(3 * (attempt + 1))
    else:
        return None
    time.sleep(1)  # 무료 서버 예절: 1초에 한 번
    body = res.json() if res.headers.get("content-type", "").startswith("application/json") else {}
    found = None
    if body.get("code") == "Ok" and body.get("routes"):
        r = body["routes"][0]
        found = {"distance": r["distance"], "path": r["geometry"]["coordinates"]}
    cache[coords] = found
    CACHE.write_text(json.dumps(cache), "utf-8")
    return found


class Heights:
    """높이(m) 알아내기: AWS 공개 지형 타일(Terrarium PNG, 확대 13단계 ≈ 16m 칸).

    한 장에 256×256 칸, 칸 색이 높이입니다: 높이 = 빨강×256 + 초록 + 파랑/256 − 32768.
    받은 타일은 .terrain/ 폴더에 두고 다시 씁니다(제주 전체 약 200장).
    """

    ZOOM = 13
    URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
    DIR = Path(__file__).parent / ".terrain"

    def __init__(self, http: httpx.Client):
        self.http = http
        self.tiles: dict[tuple[int, int], object] = {}

    def _tile(self, x: int, y: int):
        if (x, y) not in self.tiles:
            from PIL import Image  # 이 스크립트에서만 쓰는 라이브러리 (requirements-dev.txt)

            file = self.DIR / f"{self.ZOOM}-{x}-{y}.png"
            if not file.exists():
                self.DIR.mkdir(exist_ok=True)
                res = self.http.get(self.URL.format(z=self.ZOOM, x=x, y=y), timeout=30)
                res.raise_for_status()
                file.write_bytes(res.content)
            self.tiles[(x, y)] = Image.open(file).convert("RGB").load()
        return self.tiles[(x, y)]

    def at(self, lng: float, lat: float) -> float:
        n = 2**self.ZOOM * 256  # 세계 전체 가로 칸 수
        px = (lng + 180) / 360 * n
        py = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
        x, y = int(px), int(py)
        r, g, b = self._tile(x // 256, y // 256)[x % 256, y % 256]
        return r * 256 + g + b / 256 - 32768


def elevations(heights: Heights, points: list[list[float]]) -> list[float]:
    """[경도, 위도] 점들의 높이(m)"""
    return [heights.at(lng, lat) for lng, lat in points]


def build(http, heights, cache, key, kind, name, center, via, waypoints):
    """경유지를 이어 한 바퀴 코스를 만듭니다. 이상한 길이면 None."""
    loop = waypoints + [waypoints[0]]
    found = route(http, loop, cache)
    if not found:
        return None
    path = [[round(x, 5), round(y, 5)] for x, y in found["path"]]
    dist = found["distance"]
    straight = path_length([[p[1], p[0]] for p in loop])  # 경유지를 곧게 이은 길이
    # 길이 너무 돌아가면(막힌 곳을 멀리 돌아감) 러닝 코스로 맞지 않아 버립니다.
    if dist < 1500 or dist > 22000 or dist > straight * 3.5:
        return None
    samples = resample(path, PROFILE_STEP_M)
    levels = elevations(heights, [p for _, p in samples])
    profile = [[round(d), round(h)] for (d, _), h in zip(samples, levels)]
    ascent, max_grade = climb_stats(profile)
    return {
        "key": key,
        "kind": kind,
        "name": name,
        "oreum_osm_id": center["osm_id"],
        "via": via,
        "distance_m": round(dist),
        "ascent_m": ascent,
        "max_grade": max_grade,
        "difficulty": difficulty(dist, ascent, max_grade),
        "start_lat": path[0][1],
        "start_lng": path[0][0],
        "path": path,
        "profile": profile,
    }


def link_groups(oreums: list[dict]) -> list[list[dict]]:
    """오름마다 가장 가까운 두 오름(2.5km 안, 300m 보다 멀리)과 묶습니다. 같은 묶음은 한 번만."""
    groups, seen = [], set()
    for a in oreums:
        near = sorted(
            (distance_m(a["lat"], a["lng"], b["lat"], b["lng"]), b["osm_id"], b)
            for b in oreums
            if b is not a
        )
        near = [b for d, _, b in near if 300 < d <= LINK_NEAR_M][:2]
        if len(near) < 2:
            continue
        group = [a, *near]
        ids = tuple(sorted(o["osm_id"] for o in group))
        if ids not in seen:
            seen.add(ids)
            groups.append(group)
    return groups


def sql_text(value) -> str:
    return "'" + str(value).replace("'", "''") + "'"


def to_sql(courses: list[dict]) -> str:
    lines = [
        "-- seed_courses.sql — 제주 오름 러닝 코스 (api/sync_courses.py 가 만든 파일, 직접 고치지 마세요)",
        "-- 004_courses.sql 와 seed_oreums.sql 다음에 실행합니다. 같은 key 는 덮어쓰므로 여러 번 실행해도 안전합니다.",
        "-- 출처: 길 © OpenStreetMap 기여자 (ODbL 1.0) · 높이 AWS Terrain Tiles (Mapzen)",
        f"-- 만든 날: {time.strftime('%Y-%m-%d')} · 코스 {len(courses)}개",
        "",
    ]
    for c in courses:
        via = "array[" + ",".join(sql_text(v) for v in c["via"]) + "]::text[]"
        lines.append(
            "insert into public.courses (key, kind, name, oreum_id, via, distance_m, ascent_m, max_grade, difficulty,"
            " start_lat, start_lng, path, profile)\n"
            f"select {sql_text(c['key'])}, {sql_text(c['kind'])}, {sql_text(c['name'])}, o.id, {via},"
            f" {c['distance_m']}, {c['ascent_m']}, {c['max_grade']}, {sql_text(c['difficulty'])},"
            f" {c['start_lat']}, {c['start_lng']},"
            f" {sql_text(json.dumps(c['path'], separators=(',', ':')))}::jsonb,"
            f" {sql_text(json.dumps(c['profile'], separators=(',', ':')))}::jsonb\n"
            f"from public.oreums o where o.source = 'osm' and o.source_id = {sql_text(c['oreum_osm_id'])}\n"
            "on conflict (key) do update set kind = excluded.kind, name = excluded.name, oreum_id = excluded.oreum_id,"
            " via = excluded.via, distance_m = excluded.distance_m, ascent_m = excluded.ascent_m,"
            " max_grade = excluded.max_grade, difficulty = excluded.difficulty, start_lat = excluded.start_lat,"
            " start_lng = excluded.start_lng, path = excluded.path, profile = excluded.profile, updated_at = now();"
        )
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0, help="오름 몇 곳만 (시험용)")
    args = parser.parse_args()

    oreums = get_repo().list_oreums()
    if args.limit:
        oreums = oreums[: args.limit]
    cache = load_cache()
    courses = []
    with httpx.Client(headers=HEADERS) as http:
        heights = Heights(http)
        for i, o in enumerate(oreums, 1):
            c = build(
                http, heights, cache, f"loop:{o['osm_id']}", "loop", f"{o['name']} 둘레 코스", o, [o["name"]],
                circle_points(o["lat"], o["lng"], LOOP_RADIUS_M),
            )
            if c:
                courses.append(c)
            print(f"[둘레 {i}/{len(oreums)}] {o['name']}: {'O' if c else '-'}", flush=True)

        groups = link_groups(oreums)
        for i, group in enumerate(groups, 1):
            names = [g["name"] for g in group]
            c = build(
                http, heights, cache, "link:" + "+".join(sorted(g["osm_id"] for g in group)), "link",
                " · ".join(names) + " 잇기 코스", group[0], names, [(g["lat"], g["lng"]) for g in group],
            )
            if c:
                courses.append(c)
            print(f"[잇기 {i}/{len(groups)}] {' · '.join(names)}: {'O' if c else '-'}", flush=True)

    OUT.write_text(to_sql(courses), "utf-8")
    print(f"코스 {len(courses)}개 → {OUT}")


if __name__ == "__main__":
    main()
