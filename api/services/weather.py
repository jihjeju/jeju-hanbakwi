"""오늘 달리기 날씨: Open-Meteo(무료, 키 없음)에서 받아 화면에 맞는 모양으로 바꾸고, 달리기 좋은지 한 줄로 알려 줍니다.

제주 오름은 바람이 세고 날씨가 빨리 바뀌어서, 코스 출발점의 "지금"과 "앞으로 몇 시간"을 보여 줍니다.
판단(level·advice)은 순수 함수라 서버 없이 시험합니다(tests/test_weather.py).
"""

import time

import httpx

URL = "https://api.open-meteo.com/v1/forecast"
HOURS = 6  # 앞으로 몇 시간을 보여 줄지
CACHE_SECONDS = 600  # 10분 동안은 다시 묻지 않음 (속도 + 상대 서버 배려)
CACHE_MAX = 200  # 기억해 둘 곳 수 (넘으면 비움 — 메모리가 끝없이 늘지 않게)
SOURCE = "날씨 © Open-Meteo (CC BY 4.0)"

# 코스 화면에서 날씨가 늦으면 코스는 먼저 보이고 날씨만 늦게 뜨지만, 너무 오래 기다리지는 않음
_http = httpx.Client(timeout=6, headers={"User-Agent": "jeju-oreum-weather/0.1 (learning project)"})
_cache: dict[tuple[float, float], tuple[float, dict]] = {}


class WeatherUnavailable(Exception):
    """날씨 서비스가 응답하지 않을 때."""


def describe(code: int) -> tuple[str, str]:
    """날씨 번호(WMO 코드) → (한글 이름, 아이콘 이름)"""
    if code == 0:
        return "맑음", "sun"
    if code == 1:
        return "대체로 맑음", "sun"
    if code == 2:
        return "구름 조금", "cloud"
    if code == 3:
        return "흐림", "cloud"
    if code in (45, 48):
        return "안개", "fog"
    if 51 <= code <= 57:
        return "이슬비", "rain"
    if 61 <= code <= 67:
        return "비", "rain"
    if 71 <= code <= 77 or code in (85, 86):
        return "눈", "snow"
    if 80 <= code <= 82:
        return "소나기", "rain"
    if code >= 95:
        return "뇌우", "storm"
    return "흐림", "cloud"


# 비·눈이 "제법" 오는 코드 (보통·강한 비, 강한 소나기, 보통·강한 눈) — 이슬비·약한 비는 조심 정도
HEAVY_CODES = {63, 65, 66, 67, 73, 75, 81, 82, 86}


def _round(v: float | None) -> float | None:
    return None if v is None else round(float(v), 1)


def parse(data: dict) -> tuple[dict, list[dict], set[int]]:
    """Open-Meteo 응답 → (지금, 앞으로 HOURS 시간, 지금 날씨 코드). 지금의 강수 확률은 그 시각 예보에서 가져옴."""
    cur, hourly = data["current"], data["hourly"]
    code = int(cur["weather_code"])
    label, icon = describe(code)
    times = hourly["time"]
    probs = hourly.get("precipitation_probability") or [None] * len(times)
    # 지금 시각(정시로 내림)의 자리, 없으면 처음부터
    hour_now = cur["time"][:13] + ":00"
    start = times.index(hour_now) if hour_now in times else 0
    now = {
        "time": cur["time"],
        "label": label,
        "icon": icon,
        "temp": _round(cur["temperature_2m"]),
        "feels": _round(cur["apparent_temperature"]),
        "wind_ms": _round(cur["wind_speed_10m"]),
        "gust_ms": _round(cur["wind_gusts_10m"]),
        "rain_prob": None if probs[start] is None else int(probs[start]),
    }
    hours = []
    for i in range(start + 1, min(start + 1 + HOURS, len(times))):
        h_label, h_icon = describe(int(hourly["weather_code"][i]))
        hours.append(
            {
                "time": times[i],
                "label": h_label,
                "icon": h_icon,
                "temp": _round(hourly["temperature_2m"][i]),
                "wind_ms": _round(hourly["wind_speed_10m"][i]),
                "rain_prob": None if probs[i] is None else int(probs[i]),
            }
        )
    return now, hours, {code}


def judge(now: dict, hours: list[dict], code: int) -> tuple[str, str]:
    """달리기 좋은지 → (level, advice). 가장 심한 까닭 하나를 한 줄로 알려 줌.

    기준(대략): 돌풍 15m/s·바람 10m/s 이상이면 걷기도 힘들고, 체감 -5°C 이하·33°C 이상은 몸에 무리.
    """
    wind, gust, feels = now["wind_ms"] or 0, now["gust_ms"] or 0, now["feels"]
    wind_text = f"초속 {wind:.0f}m, 돌풍 {gust:.0f}m"
    soon = [now["rain_prob"] or 0] + [h["rain_prob"] or 0 for h in hours[:3]]

    # 1) 오늘은 쉬기 권함
    if now["icon"] == "storm":
        return "bad", "천둥·번개가 쳐요. 오름은 높고 트여 있어 위험하니 오늘은 쉬어요."
    if gust >= 15 or wind >= 10:
        return "bad", f"바람이 아주 세요({wind_text}). 오름 꼭대기는 더 세니 오늘은 쉬는 게 좋아요."
    if code in HEAVY_CODES:
        return "bad", f"{now['label']}가 제법 와요. 오름 흙길이 미끄러우니 오늘은 쉬어요."
    if feels is not None and feels <= -5:
        return "bad", f"체감 {feels:.0f}°C 로 아주 추워요. 오늘은 쉬는 게 좋아요."
    if feels is not None and feels >= 33:
        return "bad", f"체감 {feels:.0f}°C 로 아주 더워요. 한낮은 피하고 아침·저녁에 달려요."

    # 2) 조심
    if now["icon"] in ("rain", "snow"):
        return "caution", f"{now['label']}가 조금 와요. 오름 흙길이 미끄러우니 천천히 달려요."
    if max(soon) >= 50:
        return "caution", f"3시간 안에 비 소식이 있어요(최대 {max(soon)}%). 짧은 코스나 비옷을 챙기세요."
    if gust >= 11 or wind >= 6:
        return "caution", f"바람이 조금 강해요({wind_text}). 오름 꼭대기는 더 세니 바람막이를 챙기세요."
    if now["icon"] == "fog":
        return "caution", "안개가 껴서 앞이 잘 안 보여요. 길을 잘 보며 천천히 달려요."
    if feels is not None and feels <= 3:
        return "caution", f"체감 {feels:.0f}°C 로 쌀쌀해요. 장갑과 긴 옷을 챙기세요."
    if feels is not None and feels >= 28:
        return "caution", f"체감 {feels:.0f}°C 로 더워요. 물을 꼭 챙기세요."

    # 3) 좋음
    temp = "" if feels is None else f", 체감 {feels:.0f}°C"
    return "good", f"{now['label']}{temp} · 바람 초속 {wind:.0f}m. 달리기 좋은 날이에요."


def parse_sun(data: dict, today: str) -> dict | None:
    """오늘(제주 시각 날짜) 해 뜨는·지는 시각. 받은 자료에 없거나 모양이 다르면 None — 날씨는 그대로 보여 주게."""
    daily = data.get("daily") or {}
    try:
        i = daily["time"].index(today)
        return {"sunrise": daily["sunrise"][i], "sunset": daily["sunset"][i]}
    except (KeyError, ValueError, IndexError, TypeError, AttributeError):
        return None


def build(data: dict) -> dict:
    """Open-Meteo 응답 → 화면에 줄 모양 (docs/api.md 의 GET /weather)"""
    now, hours, codes = parse(data)
    level, advice = judge(now, hours, next(iter(codes)))
    sun = parse_sun(data, now["time"][:10])
    return {"now": now, "hours": hours, "level": level, "advice": advice, "sun": sun, "source": SOURCE}


def _fetch(lat: float, lng: float) -> dict:
    response = _http.get(
        URL,
        params={
            "latitude": lat,
            "longitude": lng,
            "current": "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m",
            "hourly": "temperature_2m,weather_code,wind_speed_10m,precipitation_probability",
            "daily": "sunrise,sunset",  # 코스 상세의 "몇 시 전에 출발하세요" 용
            "wind_speed_unit": "ms",
            "timezone": "Asia/Seoul",
            "forecast_days": 2,  # 밤에 봐도 앞으로 6시간이 다음 날로 이어지게
        },
    )
    response.raise_for_status()
    return response.json()


def get_weather(lat: float, lng: float) -> dict:
    """그 위치의 지금 날씨와 앞으로 6시간. 가까운 곳(0.05° 칸 ≈ 5km)은 10분 동안 같은 답."""
    key = (round(lat * 20) / 20, round(lng * 20) / 20)
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < CACHE_SECONDS:
        return hit[1]
    try:
        value = build(_fetch(*key))
    except (httpx.HTTPError, KeyError, ValueError, TypeError, IndexError) as error:
        raise WeatherUnavailable(str(error)) from error
    if len(_cache) >= CACHE_MAX:
        _cache.clear()
    _cache[key] = (time.time(), value)
    return value
