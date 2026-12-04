"""오늘 달리기 좋은 코스 (일). 주소 파일(routers/courses.py 의 GET /courses/today)은 today_courses 만 부릅니다.

기준 위치의 날씨를 보고 고릅니다.
- 좋음: 오름 여러 개를 잇는 코스 — 날씨 좋은 날에 길게 달려 보라고
- 조심·쉬기(비·강풍·추위·더위): 짧고 완만한 둘레 코스 — 날씨가 바뀌면 금방 돌아올 수 있게
고르기(pick)·까닭 글(reason)은 순수 함수라 서버 없이 시험합니다(tests/test_today.py).
"""

from constants import CITY_HALL
from services import courses, weather
from services.access import STATUSES
from services.artrun_live import in_jeju

PICK = 3  # 카드에 보여 줄 코스 수
SHORT_M = 5000  # "짧은" 코스: 이 거리 이하
OPEN_ACCESS = [s for s in STATUSES if s != "출입 금지"]  # 출입 금지 코스는 추천하지 않음


def weather_cause(now: dict, hours: list[dict]) -> str:
    """날씨가 나쁜 가장 큰 까닭을 "…해" 꼴로. 순서는 services/weather.py 의 judge 와 같게(심한 것 먼저)."""
    wind, gust, feels = now["wind_ms"] or 0, now["gust_ms"] or 0, now["feels"]
    soon = max([now["rain_prob"] or 0] + [h["rain_prob"] or 0 for h in hours[:3]])
    if now["icon"] == "storm":
        return "천둥·번개가 쳐서"
    if gust >= 15 or wind >= 10:
        return "바람이 아주 강해"
    if now["icon"] == "rain":
        return "비가 와서"
    if now["icon"] == "snow":
        return "눈이 와서"
    if feels is not None and feels <= -5:
        return "날이 아주 추워"
    if feels is not None and feels >= 33:
        return "날이 아주 더워"
    if soon >= 50:
        return "비 소식이 있어"
    if gust >= 11 or wind >= 6:
        return "바람이 강해"
    if now["icon"] == "fog":
        return "안개가 껴서"
    if feels is not None and feels <= 3:
        return "날이 쌀쌀해"
    if feels is not None and feels >= 28:
        return "날이 더워"
    return "날씨가 좋지 않아"


def reason(level: str, cause: str) -> str:
    """카드에 보여 줄 한 줄"""
    if level == "good":
        return "날씨가 좋아 오름 여러 개를 잇는 코스를 골랐어요."
    if level == "caution":
        return f"{cause} 짧고 완만한 코스를 골랐어요."
    return f"{cause} 오늘은 쉬는 게 좋아요. 꼭 달린다면 짧고 완만한 코스로 골랐어요."


def _fill(first: list[dict], rest: list[dict], n: int) -> list[dict]:
    """first 에서 먼저 n 개까지, 모자라면 rest 로 채움(겹치지 않게)."""
    out = first[:n]
    seen = {c["id"] for c in out}
    for c in rest:
        if len(out) >= n:
            break
        if c["id"] not in seen:
            out.append(c)
            seen.add(c["id"])
    return out


def pick(rows: list[dict], level: str, n: int = PICK) -> list[dict]:
    """rows 는 기준 위치에서 가까운 순. 날씨에 맞는 코스를 n 개까지 고릅니다."""
    if level == "good":
        links = [c for c in rows if c["kind"] == "link"]
        return _fill(links, rows, n)
    gentle = [c for c in rows if c["kind"] == "loop" and c["distance_m"] <= SHORT_M and c["difficulty"] == "쉬움"]
    shortest = sorted(rows, key=lambda c: (c["distance_m"], courses.climb_per_km(c)))
    return _fill(gentle, shortest, n)


def today_courses(repo, lat: float | None = None, lng: float | None = None) -> dict:
    """기준 위치(없거나 제주도 밖이면 제주시청)의 날씨로 오늘의 코스를 고릅니다.
    날씨를 못 받으면 weather.WeatherUnavailable 을 그대로 올려 보냄 — 주소 파일이 503 으로 바꿈."""
    if lat is None or lng is None or not in_jeju(lat, lng):
        lat, lng = CITY_HALL
    w = weather.get_weather(lat, lng)
    rows = courses.find_courses(repo, lat=lat, lng=lng, sort="near", size=1000, access=OPEN_ACCESS)["items"]
    return {
        "level": w["level"],
        "reason": reason(w["level"], weather_cause(w["now"], w["hours"])),
        "now": w["now"],
        "items": pick(rows, w["level"]),
        "source": w["source"],
    }
