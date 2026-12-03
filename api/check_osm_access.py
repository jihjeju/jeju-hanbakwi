"""코스가 출입을 막은 길·목장을 지나는지 OpenStreetMap 으로 검사 → api/data/course_osm_access.json 로 저장합니다.

실행(api 폴더에서, 로컬 DB 에 코스 자료가 있어야 함):
    python check_osm_access.py

하는 일
  1. Overpass(OpenStreetMap 검색 서버)에서 제주의 "출입 금지·사유" 길(access=private/no, foot=private/no)과
     이름에 "목장"이 든 땅을 한 번 받아 .osm_access_cache.json 에 둡니다(다시 실행하면 이것을 씀).
  2. 코스 길 위 20m 마다 점을 찍어, 막힌 길에서 12m 안이거나 목장 땅 안이면 그 거리를 셉니다.
  3. 지나는 곳이 있는 코스만 {코스 key: [{"kind": "private" | "ranch", "meters": 거리}]} 로 저장합니다.
     DB 칸이 아니라 서버와 함께 배포되는 파일이라 클라우드 DB 를 고치지 않아도 됩니다(services/access.py 가 읽음).

OSM 표시는 사람이 올린 것이라 빠지거나 틀릴 수 있습니다. 그래서 "금지"가 아니라 "주의" 근거로만 씁니다.
"""

import json
import math
from pathlib import Path

import httpx

from repo import get_repo
from services.course_math import resample

OVERPASS_URL = "https://overpass-api.de/api/interpreter"
HEADERS = {"User-Agent": "jeju-oreum-access-check/0.1 (learning project)"}
BBOX = "33.1,126.1,33.6,127.0"  # 제주 섬 전체 (남, 서, 북, 동)
QUERY = f"""
[out:json][timeout:180];
(
  way["highway"]["access"~"^(private|no)$"]["foot"!~"^(yes|designated|permissive)$"]({BBOX});
  way["highway"]["foot"~"^(private|no)$"]({BBOX});
  way["name"~"목장"]["landuse"]({BBOX});
  way["name"~"목장"]["place"]({BBOX});
);
out geom;
"""
STEP_M = 20       # 코스 길 위 점 간격
NEAR_M = 12       # 막힌 길에서 이만큼 안이면 그 길을 지난다고 봄
CELL = 0.002      # 빠르게 찾으려고 지도를 약 200m 칸으로 나눔

ROOT = Path(__file__).parent
CACHE = ROOT / ".osm_access_cache.json"
OUT = ROOT / "data" / "course_osm_access.json"


def load_osm() -> list[dict]:
    if CACHE.exists():
        return json.loads(CACHE.read_text("utf-8"))
    res = httpx.post(OVERPASS_URL, data={"data": QUERY}, headers=HEADERS, timeout=240)
    res.raise_for_status()
    ways = [e for e in res.json()["elements"] if e.get("type") == "way" and e.get("geometry")]
    CACHE.write_text(json.dumps(ways, ensure_ascii=False), "utf-8")
    return ways


def to_xy(lat: float, lng: float) -> tuple[float, float]:
    """위도·경도 → 제주 근처에서 m 단위 평면 좌표 (짧은 거리 비교용)"""
    return lng * 111_320 * math.cos(math.radians(33.4)), lat * 110_540


def seg_dist(p, a, b) -> float:
    """점 p 와 선분 ab 사이 거리(m)"""
    (px, py), (ax, ay), (bx, by) = p, a, b
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def inside(p, ring) -> bool:
    """점 p 가 닫힌 다각형 ring 안에 있는가 (광선 쏘기)"""
    x, y = p
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            hit = not hit
    return hit


class Index:
    """막힌 길 선분과 목장 다각형을 칸별로 나눠 둡니다."""

    def __init__(self, ways: list[dict]):
        self.segs: dict[tuple[int, int], list] = {}
        self.ranches: list[tuple[list, tuple]] = []  # (다각형, (남, 서, 북, 동))
        for w in ways:
            pts = [(g["lat"], g["lon"]) for g in w["geometry"]]
            tags = w.get("tags", {})
            if "highway" in tags:
                for a, b in zip(pts, pts[1:]):
                    seg = (to_xy(*a), to_xy(*b))
                    for cell in {self.cell(*a), self.cell(*b)}:
                        self.segs.setdefault(cell, []).append(seg)
            elif len(pts) >= 4 and pts[0] == pts[-1]:
                lats, lngs = [p[0] for p in pts], [p[1] for p in pts]
                self.ranches.append(([to_xy(*p) for p in pts], (min(lats), min(lngs), max(lats), max(lngs))))

    @staticmethod
    def cell(lat, lng):
        return int(lat / CELL), int(lng / CELL)

    def near_private(self, lat, lng) -> bool:
        p = to_xy(lat, lng)
        cy, cx = self.cell(lat, lng)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                for a, b in self.segs.get((cy + dy, cx + dx), []):
                    if seg_dist(p, a, b) <= NEAR_M:
                        return True
        return False

    def in_ranch(self, lat, lng) -> bool:
        p = to_xy(lat, lng)
        return any(s <= lat <= n and w <= lng <= e and inside(p, ring) for ring, (s, w, n, e) in self.ranches)


def check(path: list[list[float]], index: Index) -> list[dict]:
    """코스 길 → [{"kind", "meters"}] (지나는 거리가 있는 것만)"""
    private = ranch = 0
    for _, (lng, lat) in resample(path, STEP_M):
        private += index.near_private(lat, lng)
        ranch += index.in_ranch(lat, lng)
    out = []
    if private:
        out.append({"kind": "private", "meters": private * STEP_M})
    if ranch:
        out.append({"kind": "ranch", "meters": ranch * STEP_M})
    return out


def main():
    index = Index(load_osm())
    rows = get_repo().export_rows("courses", "id,key,path")
    result: dict[str, list[dict]] = {}
    counts = {"private": 0, "ranch": 0}
    for r in rows:
        found = check(r["path"], index)
        for f in found:
            counts[f["kind"]] += 1
        if found:
            result[r["key"]] = found
    OUT.parent.mkdir(exist_ok=True)
    # 출처: © OpenStreetMap 기여자 (ODbL 1.0) — JSON 에는 주석을 못 달아 여기와 docs/api.md 에 적습니다.
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=1, sort_keys=True) + "\n", "utf-8")
    print(f"코스 {len(rows)}개 검사: 막힌 길 지남 {counts['private']}개 · 목장 지남 {counts['ranch']}개 → {OUT}")


if __name__ == "__main__":
    main()
