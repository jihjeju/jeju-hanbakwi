"""아트런 계산 (순수 함수 — 인터넷·DB 없이 테스트합니다).

도형을 지도 위에 놓기(크기·회전·위치), 길(OSM)에 얼마나 잘 붙는지 재기, 완성도(%)·차도 비율 계산.
좌표는 코스와 같이 [경도, 위도] 순서입니다.
"""

import math

from services.course_math import path_length, resample

M_PER_DEG_LAT = 110_540
LAT0 = 33.4  # 제주 근처에서 경도 1도의 길이를 셀 때 쓰는 위도

# 큰 차도: 차가 많고 빠른 길. 이 위를 달리는 비율을 "차도 비율"로 보여 주고, 너무 많으면 후보에서 뺍니다.
BIG_ROADS = {"trunk", "trunk_link", "primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link"}
CELL = 0.002  # 길 찾기를 빠르게 하려고 지도를 약 200m 칸으로 나눔


def m_per_deg_lng(lat: float = LAT0) -> float:
    return 111_320 * math.cos(math.radians(lat))


def to_xy(lng: float, lat: float) -> tuple[float, float]:
    """경도·위도 → 제주 근처 m 단위 평면 좌표 (짧은 거리 비교용)"""
    return lng * m_per_deg_lng(), lat * M_PER_DEG_LAT


def place(outline: list[list[float]], lat: float, lng: float, size_m: float, rotate_deg: float) -> list[list[float]]:
    """0~1 도형을 (lat, lng) 가운데에, 긴 쪽이 size_m 가 되게, rotate_deg 만큼 돌려 놓습니다. → [[경도, 위도], ...]"""
    xs, ys = [p[0] for p in outline], [p[1] for p in outline]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    span = max(max(xs) - min(xs), max(ys) - min(ys)) or 1
    k = size_m / span
    a = math.radians(rotate_deg)
    out = []
    for x, y in outline:
        dx, dy = (x - cx) * k, (y - cy) * k
        rx, ry = dx * math.cos(a) - dy * math.sin(a), dx * math.sin(a) + dy * math.cos(a)
        out.append([round(lng + rx / m_per_deg_lng(lat), 6), round(lat + ry / M_PER_DEG_LAT, 6)])
    return out


def _seg_dist(p, a, b) -> float:
    (px, py), (ax, ay), (bx, by) = p, a, b
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


class RoadIndex:
    """걷는 길(OSM way) 선분을 칸별로 나눠 두고, 한 점에서 가장 가까운 길과 그 종류를 찾습니다."""

    def __init__(self, ways: list[dict]):
        self.cells: dict[tuple[int, int], list] = {}
        for w in ways:
            kind = w.get("tags", {}).get("highway", "")
            pts = [(g["lon"], g["lat"]) for g in w.get("geometry", [])]
            for a, b in zip(pts, pts[1:]):
                seg = (to_xy(*a), to_xy(*b), kind)
                # 선분이 지나는 칸에 모두 넣음 (긴 선분도 빠지지 않게 칸 크기 간격으로)
                n = max(1, int(max(abs(a[0] - b[0]), abs(a[1] - b[1])) / CELL) + 1)
                for i in range(n + 1):
                    t = i / n
                    cell = self.cell(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                    self.cells.setdefault(cell, []).append(seg)

    @staticmethod
    def cell(lng: float, lat: float) -> tuple[int, int]:
        return int(lat / CELL), int(lng / CELL)

    def nearest(self, lng: float, lat: float) -> tuple[float, str]:
        """(가장 가까운 길까지 m, 길 종류). 근처(약 200m)에 길이 없으면 (inf, "")."""
        p = to_xy(lng, lat)
        cy, cx = self.cell(lng, lat)
        best, kind = math.inf, ""
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                for a, b, k in self.cells.get((cy + dy, cx + dx), []):
                    d = _seg_dist(p, a, b)
                    if d < best:
                        best, kind = d, k
        return best, kind


def samples(path: list[list[float]], step_m: float) -> list[list[float]]:
    """선 위에 step_m 마다 점 [경도, 위도]"""
    return [p for _, p in resample(path, step_m)]


def waypoints(target: list[list[float]]) -> list[list[float]]:
    """도형 선 위에 고르게 길찾기 경유지를 찍음 (꺾이는 곳을 놓치지 않게 150m 안팎마다, 많아야 80개)"""
    step = max(150, path_length(target) / 80)
    pts = samples(target, step)
    if pts[-1] != target[-1]:
        pts.append(target[-1])
    return pts


def anchored(outline: list[list[float]], lat: float, lng: float, size_m: float, rotate_deg: float, k: int) -> list[list[float]]:
    """도형을 놓되 k 번째 점이 (lat, lng) 에 오게 옮기고, 그 점에서 시작해 한 바퀴 돌아오게 순서를 바꿈 (내 위치 = 출발점)"""
    first = place(outline, lat, lng, size_m, rotate_deg)
    p = first[k]
    moved = place(outline, lat - (p[1] - lat), lng - (p[0] - lng), size_m, rotate_deg)
    ring = moved[:-1] if moved[0] == moved[-1] else moved
    k %= len(ring)
    return ring[k:] + ring[:k] + [ring[k]]


def drop_spurs(path: list[list[float]], max_m: float = 800, back_m: float = 6) -> list[list[float]]:
    """갔다가 같은 길로 되돌아오는 곁가지를 잘라 냄.
    길찾기가 경유지를 옆 골목에 붙이면 그 골목까지 들어갔다 나오는 길이 생겨 그림이 지저분해지고 완성도가 떨어짐.
    곁가지 = 출발점으로 돌아오는데(back_m 안) 간 길이가 가장 멀리 간 거리의 2.3배 이하 (작은 고리는 이보다 훨씬 긺)."""
    xy = [to_xy(*p) for p in path]
    out, i = [], 0
    while i < len(path):
        out.append(path[i])
        best, acc, far = None, 0.0, 0.0
        for j in range(i + 1, len(path)):
            acc += math.dist(xy[j - 1], xy[j])
            if acc > max_m:
                break
            d = math.dist(xy[i], xy[j])
            far = max(far, d)
            if d <= back_m and acc >= 30 and acc <= 2.3 * far:
                best = j
        i = best + 1 if best else i + 1
    if out[-1] != path[-1]:
        out.append(path[-1])  # 끝점(내 위치로 돌아옴)은 남김
    return out


def near_share(path: list[list[float]], roads: "RoadIndex", near_m: float = 15, step_m: float = 25) -> int:
    """길 중 roads(예: 큰 차도만 넣은 색인)에서 near_m 안을 지나는 비율(%)"""
    pts = samples(path, step_m)
    return round(100 * sum(roads.nearest(*p)[0] <= near_m for p in pts) / len(pts)) if pts else 0


def road_fit(target: list[list[float]], roads: RoadIndex, step_m: float = 30, cap_m: float = 80) -> float:
    """도형이 길에 얼마나 붙어 있나: 도형 위 점에서 가장 가까운 길까지 평균 거리(m, 멀면 cap_m). 작을수록 좋음.
    길찾기를 부르기 전에 많은 후보를 빨리 거르는 데 씁니다."""
    pts = samples(target, step_m)
    return sum(min(roads.nearest(*p)[0], cap_m) for p in pts) / len(pts)


def _near_ratio(src: list[list[float]], dst: list[list[float]], tol_m: float) -> float:
    """src 위 점 중 dst 선에서 tol_m 안에 있는 비율"""
    segs = [(to_xy(*a), to_xy(*b)) for a, b in zip(dst, dst[1:])]
    if not src or not segs:
        return 0.0
    hit = 0
    for p in src:
        q = to_xy(*p)
        if any(_seg_dist(q, a, b) <= tol_m for a, b in segs):
            hit += 1
    return hit / len(src)


def fit_score(target: list[list[float]], path: list[list[float]], tol_m: float = 40, step_m: float = 25) -> int:
    """완성도(%): 도형을 얼마나 따라가는지(재현율)와 길이 도형 밖으로 얼마나 새는지(정밀도)의 조화 평균 × 100."""
    recall = _near_ratio(samples(target, step_m), path, tol_m)
    precision = _near_ratio(samples(path, step_m), target, tol_m)
    if recall + precision == 0:
        return 0
    return round(200 * recall * precision / (recall + precision))


def big_road_pct(path: list[list[float]], roads: RoadIndex, step_m: float = 25, near_m: float = 20) -> int:
    """길 중 큰 차도(BIG_ROADS) 위를 달리는 비율(%). 길을 못 찾은 점은 셈에서 뺍니다."""
    on_road = big = 0
    for p in samples(path, step_m):
        d, kind = roads.nearest(*p)
        if d <= near_m:
            on_road += 1
            big += kind in BIG_ROADS
    return round(100 * big / on_road) if on_road else 0
