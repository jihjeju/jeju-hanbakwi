"""오늘 달리기 좋은 코스: 날씨 → 고르기·까닭 글 · 주소(진짜 날씨 서버는 부르지 않음)."""

import httpx
import pytest

from services import today, weather
from tests.test_weather import om


@pytest.fixture(autouse=True)
def empty_cache():
    weather._cache.clear()


def row(i, kind="loop", km=3.0, diff="쉬움", ascent=20):
    return {"id": i, "kind": kind, "distance_m": int(km * 1000), "difficulty": diff, "ascent_m": ascent}


# 가까운 순으로 늘어놓은 코스들
ROWS = [
    row(1, km=7.0),                              # 길어서 짧은 코스 아님
    row(2, kind="link", km=11.0, diff="어려움"),  # 오름 잇기
    row(3, km=4.0, diff="보통"),                  # 짧지만 쉬움 아님
    row(4, km=2.5),                              # 짧고 쉬움
    row(5, kind="link", km=8.0, diff="보통"),
    row(6, km=4.8),                              # 짧고 쉬움
    row(7, km=1.2),                              # 짧고 쉬움 (가장 멂)
]


def ids(items):
    return [c["id"] for c in items]


def test_good_day_picks_link_courses_first():
    assert ids(today.pick(ROWS, "good")) == [2, 5, 1]  # 잇기 2개 + 가까운 것으로 채움


def test_bad_or_caution_picks_short_gentle_loops_nearest():
    assert ids(today.pick(ROWS, "caution")) == [4, 6, 7]
    assert ids(today.pick(ROWS, "bad")) == [4, 6, 7]


def test_fill_with_shortest_when_not_enough_gentle():
    rows = [row(1, km=9.0), row(2, km=4.0, diff="보통"), row(3, km=2.0), row(4, km=6.0)]
    assert ids(today.pick(rows, "caution")) == [3, 2, 4]  # 짧고 쉬운 것 1개 + 짧은 순


def test_few_courses():
    assert ids(today.pick([row(1)], "good")) == [1]
    assert today.pick([], "bad") == []


@pytest.mark.parametrize(
    "kw, word",
    [
        ({"code": 95}, "천둥"),
        ({"wind": 11}, "바람이 아주 강해"),
        ({"code": 61}, "비가 와서"),
        ({"code": 71}, "눈이 와서"),
        ({"probs": {"2026-12-03T17:00": 60}}, "비 소식"),
        ({"wind": 7}, "바람이 강해"),
        ({"code": 45}, "안개"),
        ({"feels": 2}, "쌀쌀"),
        ({"feels": 29}, "더워"),
    ],
)
def test_cause_follows_weather(kw, word):
    w = weather.build(om(**kw))
    assert word in today.weather_cause(w["now"], w["hours"])


def test_reason_line():
    assert today.reason("good", "") == "날씨가 좋아 오름 여러 개를 잇는 코스를 골랐어요."
    assert today.reason("caution", "바람이 강해") == "바람이 강해 짧고 완만한 코스를 골랐어요."
    assert "쉬는 게 좋아요" in today.reason("bad", "비가 와서")


def test_route_windy_day(client, monkeypatch):
    calls = []
    monkeypatch.setattr(weather, "_fetch", lambda lat, lng: calls.append((lat, lng)) or om(wind=7))
    r = client.get("/courses/today")
    assert r.status_code == 200
    body = r.json()
    assert body["level"] == "caution" and body["reason"] == "바람이 강해 짧고 완만한 코스를 골랐어요."
    # 가짜 코스 4개 중 짧고 쉬운 둘레: 새별(2.6km) 먼저, 모자라면 짧은 순
    assert [c["id"] for c in body["items"]] == [2, 1, 3]
    assert body["items"][0]["away_m"] is not None and body["source"].startswith("날씨")
    assert calls == [(33.5, 126.55)]  # 위치 없으면 제주시청 (0.05° 칸으로 맞춘 값)


def test_route_good_day_near_position(client, monkeypatch):
    monkeypatch.setattr(weather, "_fetch", lambda lat, lng: om())
    body = client.get("/courses/today", params={"lat": 33.47, "lng": 126.82}).json()
    assert body["level"] == "good" and body["items"][0]["kind"] == "link"
    assert len(body["items"]) == 3


def test_route_outside_jeju_uses_city_hall(client, monkeypatch):
    calls = []
    monkeypatch.setattr(weather, "_fetch", lambda lat, lng: calls.append((lat, lng)) or om())
    assert client.get("/courses/today", params={"lat": 37.56, "lng": 126.97}).status_code == 200  # 서울
    assert calls == [(33.5, 126.55)]


def test_route_hides_when_weather_down(client, monkeypatch):
    def down(lat, lng):
        raise httpx.ReadTimeout("slow")

    monkeypatch.setattr(weather, "_fetch", down)
    r = client.get("/courses/today")
    assert r.status_code == 503 and "날씨" in r.json()["detail"]


def test_today_is_not_a_course_id(client, monkeypatch):
    monkeypatch.setattr(weather, "_fetch", lambda lat, lng: om())
    assert client.get("/courses/today").status_code == 200
    assert client.get("/courses/2").json()["id"] == 2
