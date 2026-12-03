"""오늘 달리기 날씨: Open-Meteo 응답 바꾸기 · 달리기 판단 · 주소(진짜 날씨 서버는 부르지 않음)."""

import httpx
import pytest

from services import weather


def om(code=2, temp=12.3, feels=9.8, wind=3.0, gust=5.0, probs=None, now="2026-12-03T15:15"):
    """가짜 Open-Meteo 응답: 오늘 0시부터 48시간"""
    times = [f"2026-12-0{3 + h // 24}T{h % 24:02d}:00" for h in range(48)]
    probs = probs or {}
    return {
        "current": {"time": now, "temperature_2m": temp, "apparent_temperature": feels, "weather_code": code,
                    "wind_speed_10m": wind, "wind_gusts_10m": gust},
        "hourly": {"time": times, "temperature_2m": [10.0] * 48, "weather_code": [3] * 48, "wind_speed_10m": [4.0] * 48,
                   "precipitation_probability": [probs.get(t, 0) for t in times]},
    }


@pytest.fixture(autouse=True)
def empty_cache():
    weather._cache.clear()


def test_parse_now_and_next_six_hours():
    w = weather.build(om(probs={"2026-12-03T15:00": 10}))
    assert w["now"] == {"time": "2026-12-03T15:15", "label": "구름 조금", "icon": "cloud", "temp": 12.3, "feels": 9.8,
                        "wind_ms": 3.0, "gust_ms": 5.0, "rain_prob": 10}  # 지금의 강수 확률은 15시 예보에서
    assert [h["time"] for h in w["hours"]] == [f"2026-12-03T{h}:00" for h in range(16, 22)]
    assert w["hours"][0] == {"time": "2026-12-03T16:00", "label": "흐림", "icon": "cloud", "temp": 10.0, "wind_ms": 4.0, "rain_prob": 0}
    assert w["source"].startswith("날씨 © Open-Meteo")


def test_late_night_hours_continue_to_next_day():
    w = weather.build(om(now="2026-12-03T22:40"))
    assert [h["time"][-5:] for h in w["hours"]] == ["23:00", "00:00", "01:00", "02:00", "03:00", "04:00"]
    assert w["hours"][1]["time"].startswith("2026-12-04")


@pytest.mark.parametrize(
    "kw, level, word",
    [
        ({}, "good", "달리기 좋은 날"),
        ({"code": 95}, "bad", "천둥"),
        ({"wind": 11}, "bad", "아주 세요"),
        ({"gust": 16}, "bad", "아주 세요"),
        ({"code": 63}, "bad", "제법"),
        ({"feels": -6}, "bad", "아주 추워요"),
        ({"feels": 34}, "bad", "아주 더워요"),
        ({"code": 61}, "caution", "조금 와요"),
        ({"probs": {"2026-12-03T17:00": 60}}, "caution", "비 소식"),
        ({"wind": 7}, "caution", "바람막이"),
        ({"gust": 12}, "caution", "바람막이"),
        ({"code": 45}, "caution", "안개"),
        ({"feels": 2}, "caution", "쌀쌀"),
        ({"feels": 29}, "caution", "물을"),
    ],
)
def test_running_level(kw, level, word):
    w = weather.build(om(**kw))
    assert w["level"] == level
    assert word in w["advice"]


def test_rain_later_than_three_hours_is_still_good():
    assert weather.build(om(probs={"2026-12-03T20:00": 90}))["level"] == "good"


def test_most_serious_reason_wins():
    w = weather.build(om(wind=12, feels=2))  # 센 바람(쉬기) + 쌀쌀(조심) → 쉬기
    assert w["level"] == "bad" and "바람" in w["advice"]


def test_cache_nearby_for_ten_minutes(monkeypatch):
    calls = []
    monkeypatch.setattr(weather, "_fetch", lambda lat, lng: calls.append((lat, lng)) or om())
    weather.get_weather(33.361, 126.351)
    weather.get_weather(33.364, 126.349)  # 약 300m 옆: 같은 칸
    assert len(calls) == 1
    weather.get_weather(33.50, 126.53)
    assert len(calls) == 2


def test_unavailable_when_service_fails(monkeypatch):
    def down(lat, lng):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(weather, "_fetch", down)
    with pytest.raises(weather.WeatherUnavailable):
        weather.get_weather(33.36, 126.35)
    monkeypatch.setattr(weather, "_fetch", lambda lat, lng: {"current": {}})  # 모양이 바뀐 응답
    with pytest.raises(weather.WeatherUnavailable):
        weather.get_weather(33.36, 126.35)


def test_route(client, monkeypatch):
    monkeypatch.setattr(weather, "_fetch", lambda lat, lng: om(wind=7))
    r = client.get("/weather", params={"lat": 33.36, "lng": 126.35})
    assert r.status_code == 200
    body = r.json()
    assert body["level"] == "caution" and len(body["hours"]) == 6 and body["now"]["icon"] == "cloud"


def test_route_outside_jeju_and_down(client, monkeypatch):
    assert client.get("/weather", params={"lat": 37.56, "lng": 126.97}).status_code == 422  # 서울
    assert client.get("/weather", params={"lat": 33.36}).status_code == 422  # 경도 없음

    def down(lat, lng):
        raise httpx.ReadTimeout("slow")

    monkeypatch.setattr(weather, "_fetch", down)
    r = client.get("/weather", params={"lat": 33.36, "lng": 126.35})
    assert r.status_code == 503 and "날씨" in r.json()["detail"]


def with_sun(data):
    """가짜 응답에 오늘·내일 일출·일몰을 붙임"""
    data["daily"] = {"time": ["2026-12-03", "2026-12-04"], "sunrise": ["2026-12-03T07:22", "2026-12-04T07:23"],
                     "sunset": ["2026-12-03T17:24", "2026-12-04T17:24"]}
    return data


def test_sunrise_sunset_of_today():
    assert weather.build(with_sun(om()))["sun"] == {"sunrise": "2026-12-03T07:22", "sunset": "2026-12-03T17:24"}
    # 밤 12시가 넘으면 그날(4일) 것
    assert weather.build(with_sun(om(now="2026-12-04T00:30")))["sun"]["sunset"] == "2026-12-04T17:24"


def test_sun_missing_does_not_break_weather():
    assert weather.build(om())["sun"] is None  # daily 없음
    data = with_sun(om())
    data["daily"]["sunset"] = []  # 모양이 틀림
    w = weather.build(data)
    assert w["sun"] is None and w["level"] == "good"


def test_route_has_sun(client, monkeypatch):
    monkeypatch.setattr(weather, "_fetch", lambda lat, lng: with_sun(om()))
    body = client.get("/weather", params={"lat": 33.36, "lng": 126.35}).json()
    assert body["sun"] == {"sunrise": "2026-12-03T07:22", "sunset": "2026-12-03T17:24"}
