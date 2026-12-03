"""아트런: 도형 놓기 · 완성도 · 차도 비율 계산과 후보 꺼내기 (인터넷 없이)"""

import random

import pytest

from services import artrun
from services.artrun_math import RoadIndex, big_road_pct, fit_score, place, road_fit
from services.artrun_shapes import SHAPES, find_shape
from services.course_math import distance_m, path_length

SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]


def way(kind, pts):
    return {"tags": {"highway": kind}, "geometry": [{"lon": x, "lat": y} for x, y in pts]}


def test_shapes_are_one_stroke_and_normalized():
    assert len(SHAPES) >= 10
    assert len({s["key"] for s in SHAPES}) == len(SHAPES)
    for s in SHAPES:
        assert len(s["outline"]) >= 5
        assert all(-0.05 <= v <= 1.05 for p in s["outline"] for v in p)  # place() 가 테두리로 맞추니 조금 넘쳐도 됨


def test_find_shape_by_name_word_and_part():
    assert find_shape("귤")["key"] == "gyul"
    assert find_shape("감귤나무")["key"] == "gyul"
    assert find_shape(" 해녀 ")["key"] == "taewak"
    assert find_shape("돌하르방")["key"] == "dolhareubang"
    assert find_shape("비행기") is None
    assert find_shape("") is None


def test_place_sets_size_and_center():
    pts = place(SQUARE, 33.5, 126.5, 1000, 0)
    width = distance_m(pts[0][1], pts[0][0], pts[1][1], pts[1][0])
    assert width == pytest.approx(1000, rel=0.01)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    assert (min(xs) + max(xs)) / 2 == pytest.approx(126.5, abs=1e-5)
    assert (min(ys) + max(ys)) / 2 == pytest.approx(33.5, abs=1e-5)
    turned = place(SQUARE, 33.5, 126.5, 1000, 90)  # 90도 돌려도 크기는 그대로
    assert path_length(turned) == pytest.approx(path_length(pts), rel=0.01)


def test_fit_score_full_when_same_and_low_when_off():
    target = place(SQUARE, 33.5, 126.5, 1000, 0)
    assert fit_score(target, target) == 100
    far = place(SQUARE, 33.52, 126.5, 1000, 0)  # 2km 떨어진 곳
    assert fit_score(target, far) == 0
    half = target[:3]  # 반만 따라감 → 재현율 절반, 정밀도 100%
    assert 55 <= fit_score(target, half) <= 75


def test_road_fit_and_big_road_pct():
    target = place(SQUARE, 33.5, 126.5, 600, 0)
    roads = RoadIndex([way("residential", target[:3]), way("primary", target[2:])])
    assert road_fit(target, roads) < 1  # 도형이 길 위에 그대로
    assert 40 <= big_road_pct(target, roads) <= 60  # 절반은 큰길
    empty = RoadIndex([])
    assert road_fit(target, empty, cap_m=80) == 80
    assert big_road_pct(target, empty) == 0


def cand(rank, score):
    return {"rank": rank, "score": score, "distance_m": 6500, "big_road_pct": 10, "start_lat": 33.5,
            "start_lng": 126.5, "path": [[126.5, 33.5], [126.51, 33.5]], "target": [[126.5, 33.5], [126.51, 33.5]]}


DATA = {
    "source": artrun.SOURCE,
    "zones": [{"key": "a", "name": "가 구역", "lat": 33.5, "lng": 126.5},
              {"key": "b", "name": "나 구역", "lat": 33.25, "lng": 126.56}],
    "runs": {"gyul:a": [cand(1, 80), cand(2, 70)], "heart:a": [cand(1, 60)], "gyul:b": []},
}


def test_artrun_by_shape_word_and_zone():
    r = artrun.artrun(word="감귤", data=DATA)
    assert r["shape"]["key"] == "gyul" and r["zone"]["key"] == "a"
    assert [c["rank"] for c in r["candidates"]] == [1, 2]
    assert r["candidates"][0]["minutes"] == 42 and r["candidates"][0]["kcal"] > 0  # 6.5km × 6.5분
    assert artrun.artrun("gyul", zone_key="b", data=DATA)["candidates"] == []
    with pytest.raises(artrun.NotFound):
        artrun.artrun(word="비행기", data=DATA)
    with pytest.raises(artrun.NotFound):
        artrun.artrun("nope", data=DATA)
    with pytest.raises(artrun.NotFound):
        artrun.artrun("gyul", zone_key="zz", data=DATA)


def test_random_only_with_candidates_and_exclude():
    seen = {artrun.random_artrun(data=DATA, rng=random.Random(i))["shape"]["key"] for i in range(30)}
    assert seen == {"gyul", "heart"}  # 후보가 없는 도형·구역은 안 나옴
    for i in range(10):
        assert artrun.random_artrun(exclude="gyul", data=DATA, rng=random.Random(i))["shape"]["key"] == "heart"
    with pytest.raises(artrun.NotFound):
        artrun.random_artrun(zone_key="b", data=DATA)


def test_routes(client, monkeypatch):
    monkeypatch.setattr(artrun, "load", lambda: DATA)
    body = client.get("/artrun/shapes").json()
    assert len(body["shapes"]) == len(SHAPES) and body["zones"][0]["key"] == "a"
    r = client.get("/artrun", params={"word": "귤"})
    assert r.status_code == 200 and r.json()["candidates"][0]["score"] == 80
    assert client.get("/artrun", params={"word": "비행기"}).status_code == 404
    assert client.get("/artrun").status_code == 422
    assert client.get("/artrun/random", params={"exclude": "heart"}).json()["shape"]["key"] == "gyul"
    assert client.get("/artrun/random", params={"zone": "b"}).status_code == 404


# ---- 내 위치 아트런 (가짜 길찾기로) ----
from services import artrun_live  # noqa: E402
from services.artrun_math import anchored, drop_spurs  # noqa: E402


def test_anchored_starts_and_ends_at_my_position():
    outline = SHAPES[0]["outline"]
    pts = anchored(outline, 33.5, 126.53, 2000, 15, 7)
    assert pts[0] == pts[-1]
    assert distance_m(pts[0][1], pts[0][0], 33.5, 126.53) < 2  # 7번째 점이 내 위치로
    assert len(pts) == len(outline)


def test_drop_spurs_cuts_out_and_back_but_keeps_loops():
    d = 0.001  # 약 90~110m
    # 동쪽으로 가다가 북쪽 골목에 300m 들어갔다 같은 길로 나와 다시 동쪽으로
    spur = [[0, 0], [d, 0], [d, d], [d, 2 * d], [d, 3 * d], [d, 2 * d], [d, d], [d, 0], [2 * d, 0]]
    assert drop_spurs(spur) == [[0, 0], [d, 0], [2 * d, 0]]
    # 한 바퀴 도는 작은 고리(400m 남짓)는 곁가지가 아니라 그대로 둠
    loop = [[0, 0], [d, 0], [d, d], [0, d], [0, 0]]
    assert drop_spurs(loop) == loop


def test_near_targets_in_city_sit_closer_to_roads():
    roads, areas = artrun_live.city_roads()
    assert areas, "data/artrun_roads.json 이 있어야 함"
    shape = SHAPES[0]
    picked = artrun_live._targets(shape, 33.4849, 126.4802, random.Random(0), roads, city=True)
    rand = artrun_live._targets(shape, 33.4849, 126.4802, random.Random(0), roads, city=False)
    assert len(picked) == len(rand) == artrun_live.TRIES
    avg = lambda ts: sum(road_fit(t, roads) for t in ts) / len(ts)  # noqa: E731
    assert avg(picked) < avg(rand)  # 길찾기 전에 길에 더 잘 붙는 자리를 고름


def test_near_artrun_starts_at_my_position_and_excludes():
    calls = []

    def fake_route(points):  # 경유지를 그대로 잇는 길찾기 (길이 도형과 똑같음)
        calls.append(points)
        return points

    r = artrun_live.near_artrun(33.5, 126.53, exclude="gyul", rng=random.Random(3), route=fake_route)
    assert r["shape"]["key"] != "gyul"
    assert r["zone"]["key"] == "near"
    assert len(calls) == artrun_live.TRIES and len(r["candidates"]) == artrun_live.KEEP
    c = r["candidates"][0]
    assert c["score"] >= 95 and c["rank"] == 1
    assert distance_m(c["start_lat"], c["start_lng"], 33.5, 126.53) < 2
    assert c["minutes"] > 0 and c["big_road_pct"] is not None  # 연동·원도심 자료 범위 안


def test_near_artrun_unknown_big_road_outside_data_and_errors():
    r = artrun_live.near_artrun(33.45, 126.30, rng=random.Random(1), route=lambda p: p)  # 애월 쪽: 차도 자료 밖
    assert r["candidates"][0]["big_road_pct"] is None
    calls = []
    assert artrun_live.near_artrun(33.45, 126.30, route=lambda p: calls.append(p))["candidates"] == []
    assert len(calls) == artrun_live.TRIES * artrun_live.SHAPE_TRIES  # 첫 도형이 안 되면 다른 도형으로 한 번 더

    def down(points):
        raise artrun_live.RouteError

    with pytest.raises(artrun_live.RouteError):
        artrun_live.near_artrun(33.5, 126.53, route=down)


def test_near_route(client, monkeypatch):
    monkeypatch.setattr(artrun_live, "osrm_route", lambda p: p)
    r = client.get("/artrun/near", params={"lat": 33.5, "lng": 126.53})
    assert r.status_code == 200 and r.json()["zone"]["name"] == "내 위치"
    assert client.get("/artrun/near", params={"lat": 37.5, "lng": 127.0}).status_code == 422  # 서울
    assert client.get("/artrun/near").status_code == 422
