"""러닝 코스 계산 (순수 함수 — 같은 입력이면 같은 결과, DB·인터넷 없이 테스트합니다).

코스를 만들 때(sync_courses.py)와 코스를 보여 줄 때(services/courses.py) 같이 씁니다.
좌표는 길 자료(GeoJSON)를 따라 [경도, 위도] 순서입니다. 함수 인자로 받을 때만 (위도, 경도)로 씁니다.
"""

import math

EARTH_M = 6_371_000

# 예상 시간·칼로리의 기준. 화면에 "기준"으로 함께 안내합니다.
PACE_MIN_PER_KM = 6.5        # 편하게 달리는 빠르기 (1km 에 6분 30초)
CLIMB_M_PER_MIN = 20         # 오르막 20m 마다 1분 더
RUNNER_KG = 65               # 칼로리 계산 몸무게
KCAL_PER_KG_KM = 1.036       # 달리기 칼로리 = 몸무게(kg) × 거리(km) × 1.036 (널리 쓰는 어림식)

# 거리 칩. 화면이 이 이름 그대로 보냅니다. (끝 값은 포함하지 않음)
BANDS = {"0-3": (0, 3000), "3-5": (3000, 5000), "5-10": (5000, 10000), "10-": (10000, math.inf)}


def distance_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """두 점 사이 거리(m). 지구를 공으로 보는 하버사인 공식."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_M * math.asin(math.sqrt(a))


def circle_points(lat: float, lng: float, radius_m: float, count: int = 4) -> list[tuple[float, float]]:
    """오름 둘레를 도는 길찾기 경유지: 중심에서 radius_m 떨어진 점 count 개(북쪽부터 시계 방향)."""
    points = []
    for i in range(count):
        angle = 2 * math.pi * i / count
        d_lat = radius_m * math.cos(angle) / 111_320
        d_lng = radius_m * math.sin(angle) / (111_320 * math.cos(math.radians(lat)))
        points.append((lat + d_lat, lng + d_lng))
    return points


def path_length(path: list[list[float]]) -> float:
    """길 [[경도, 위도], ...] 의 전체 길이(m)"""
    return sum(distance_m(a[1], a[0], b[1], b[0]) for a, b in zip(path, path[1:]))


def resample(path: list[list[float]], step_m: float) -> list[tuple[float, list[float]]]:
    """길을 step_m 마다 점 하나씩 다시 찍습니다. → [(출발부터 거리, [경도, 위도]), ...] (처음·끝 점 포함)

    높이를 일정한 간격으로 물어보기 위해 씁니다.
    """
    if not path:
        return []
    out = [(0.0, list(path[0]))]
    walked = 0.0       # 지금 점까지 걸은 거리
    next_at = step_m   # 다음에 점을 찍을 거리
    for a, b in zip(path, path[1:]):
        seg = distance_m(a[1], a[0], b[1], b[0])
        while seg > 0 and next_at <= walked + seg:
            t = (next_at - walked) / seg
            out.append((next_at, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]))
            next_at += step_m
        walked += seg
    if walked - out[-1][0] > 1:  # 마지막 점(도착)이 빠졌으면 넣기
        out.append((walked, list(path[-1])))
    return out


def climb_stats(profile: list[list[float]]) -> tuple[int, float]:
    """높이 [[거리, 높이], ...] → (오르막 합계 m, 가장 가파른 경사 %)"""
    ascent = 0.0
    max_grade = 0.0
    for (d1, e1), (d2, e2) in zip(profile, profile[1:]):
        rise = e2 - e1
        if rise > 0:
            ascent += rise
        run = d2 - d1
        if run >= 20:  # 너무 짧은 구간은 높이 자료 오차가 커서 경사 계산에서 뺍니다
            max_grade = max(max_grade, abs(rise) / run * 100)
    return round(ascent), round(max_grade, 1)


def difficulty(distance: float, ascent: float, max_grade: float) -> str:
    """난이도: 1km 마다 얼마나 오르는지가 기준 (22m↑ 보통, 35m↑ 어려움).

    오름 코스는 대부분 조금씩 오르내려서, 예전 기준(12m · 30m)으로는 쉬움이 8% 뿐이라 입문자가 고를 게 없었음.
    → 쉬움 > 보통 > 어려움 순으로 많도록(약 44% · 36% · 20%) 다시 정함.
    가장 가파른 곳(max_grade)은 16m 격자 높이 자료라 실제보다 크게 나오기 쉬워,
    40% 넘는 아주 가파른 곳(계단 등)이 있을 때만 '쉬움'을 '보통'으로 올림.
    """
    per_km = ascent / max(distance / 1000, 0.1)
    if per_km >= 35:
        return "어려움"
    if per_km >= 22 or max_grade >= 40:
        return "보통"
    return "쉬움"


def estimate_minutes(distance: float, ascent: float) -> int:
    """예상 시간(분): 편한 빠르기 + 오르막 덤"""
    return round(distance / 1000 * PACE_MIN_PER_KM + ascent / CLIMB_M_PER_MIN)


def estimate_kcal(distance: float) -> int:
    return round(RUNNER_KG * distance / 1000 * KCAL_PER_KG_KM)


def in_band(distance: float, band: str) -> bool:
    """거리 칩(band) 범위 안인가. band 가 비었으면 모두 통과."""
    if not band:
        return True
    low, high = BANDS[band]
    return low <= distance < high


def shape_of(path: list[list[float]], count: int = 48) -> list[list[float]]:
    """코스 모양 그림용으로 길을 count 점 안팎으로 줄입니다. 길을 따라 고른 간격으로 점을 찍고, 처음·끝 점을 꼭 넣습니다.

    목록 화면에서 코스마다 작은 그림을 그릴 때 쓰므로, 전체 길(path) 대신 이것만 보냅니다.
    """
    if len(path) <= count:
        return [[round(x, 5), round(y, 5)] for x, y in path]
    step = path_length(path) / (count - 1)
    points = [p for _, p in resample(path, step)]
    return [[round(x, 5), round(y, 5)] for x, y in points]


def reverse_course(path: list[list[float]], profile: list[list[float]]) -> tuple[list[list[float]], list[list[float]]]:
    """같은 한 바퀴를 반대 방향으로. 높이의 '출발부터 거리'도 뒤집어 다시 셉니다."""
    total = profile[-1][0] if profile else 0
    return list(reversed(path)), [[total - d, e] for d, e in reversed(profile)]


def cut_path(path: list[list[float]], length_m: float) -> list[list[float]]:
    """길의 출발점부터 length_m 까지만 남깁니다. 끝 점은 선분 위에 새로 찍습니다."""
    if not path:
        return []
    out = [list(path[0])]
    walked = 0.0
    for a, b in zip(path, path[1:]):
        seg = distance_m(a[1], a[0], b[1], b[0])
        if walked + seg >= length_m:
            t = (length_m - walked) / seg if seg > 0 else 0
            out.append([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
            return out
        out.append(list(b))
        walked += seg
    return out  # 길이 length_m 보다 짧으면 끝까지


def cut_profile(profile: list[list[float]], length_m: float) -> list[list[float]]:
    """높이 자료를 출발부터 length_m 까지만. 끝 높이는 앞뒤 점 사이를 비례로 채웁니다."""
    out = [p for p in profile if p[0] < length_m]
    after = next((p for p in profile if p[0] >= length_m), None)
    if after is None:
        return out
    if not out:
        return [[length_m, after[1]]]
    (d1, e1), (d2, e2) = out[-1], after
    out.append([length_m, e1 + (e2 - e1) * (length_m - d1) / (d2 - d1)])
    return out


def out_and_back(path: list[list[float]], profile: list[list[float]], target_m: float) -> tuple[list, list]:
    """출발점에서 길을 따라 target_m 의 절반만큼 갔다가 같은 길로 되돌아오는 코스 → (길, 높이).

    한 방향으로만 자르면 출발점(대개 주차장)과 먼 곳에서 끝나서, 되돌아오게 해 출발점 = 도착점을 지킵니다.
    """
    go = cut_path(path, target_m / 2)
    half = path_length(go)
    up = cut_profile(profile, half)
    back = [[2 * half - d, e] for d, e in reversed(up[:-1])]
    return go + [list(p) for p in reversed(go[:-1])], [[round(d, 1), round(e, 1)] for d, e in up + back]
