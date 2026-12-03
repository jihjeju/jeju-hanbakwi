"""출발점 근처 편의시설: OSM 응답 바꾸기 · 거리 · 정렬 · 주소 (진짜 OSM 서버는 부르지 않음)."""

from services import nearby

START = (33.3665, 126.3570)  # 새별오름 근처 아무 점


def east(m: float) -> float:
    """START 에서 동쪽으로 m 만큼 간 경도 (제주 위도에서 경도 1° ≈ 92.9km)"""
    return START[1] + m / 92_900


def test_parse_nodes_ways_and_names():
    rows = nearby.parse_elements([
        {"type": "node", "lat": 33.1, "lon": 126.1, "tags": {"amenity": "parking", "name": "새별오름 주차장"}},
        {"type": "way", "center": {"lat": 33.2, "lon": 126.2}, "tags": {"amenity": "parking"}},  # 넓은 주차장 → 가운데 점
        {"type": "node", "lat": 33.3, "lon": 126.3, "tags": {"amenity": "toilets", "name": "Toilet", "name:ko": "공중화장실"}},
        {"type": "node", "lat": 33.4, "lon": 126.4, "tags": {"highway": "bus_stop", "name": " 새별오름 "}},
    ])
    assert rows == [
        ("parking", "새별오름 주차장", 33.1, 126.1),
        ("parking", "주차장", 33.2, 126.2),         # 이름 없으면 종류 이름
        ("toilet", "공중화장실", 33.3, 126.3),       # 한국어 이름이 먼저
        ("bus_stop", "새별오름", 33.4, 126.4),
    ]


def test_parse_skips_private_unknown_and_pointless():
    rows = nearby.parse_elements([
        {"type": "node", "lat": 33.1, "lon": 126.1, "tags": {"amenity": "parking", "access": "private"}},
        {"type": "node", "lat": 33.1, "lon": 126.1, "tags": {"amenity": "toilets", "access": "customers"}},
        {"type": "node", "lat": 33.1, "lon": 126.1, "tags": {"amenity": "cafe"}},
        {"type": "relation", "tags": {"amenity": "parking"}},  # 점이 없음
        {"type": "node", "lat": 33.1, "lon": 126.1},           # 태그 없음
        {"type": "node", "lat": 33.1, "lon": 126.1, "tags": {"highway": "bus_stop", "name": "Black Sand Beach"}},  # 영어 이름뿐
    ])
    assert rows == []


def test_parse_prefers_hangul_name():
    rows = nearby.parse_elements([
        {"type": "node", "lat": 33.1, "lon": 126.1, "tags": {"highway": "bus_stop", "name": "영실 버스 종점", "name:ko": "Yeongsil"}},
        {"type": "node", "lat": 33.1, "lon": 126.1, "tags": {"amenity": "toilets", "name": "Public Toilet"}},
        {"type": "node", "lat": 33.1, "lon": 126.1, "tags": {"highway": "bus_stop"}},  # 이름 없음 → 종류 이름
    ])
    assert [r[1] for r in rows] == ["영실 버스 종점", "화장실", "버스 정류장"]


def test_find_within_radius_sorted_by_distance():
    table = [
        ("toilet", "화장실", START[0], east(300)),
        ("parking", "먼 주차장", START[0], east(1200)),  # 1km 밖
        ("parking", "주차장", START[0], east(100)),
        ("bus_stop", "새별오름", START[0], east(600)),
    ]
    got = nearby.find_nearby(*START, table=table)
    assert [(p["name"], p["distance_m"]) for p in got["items"]] == [("주차장", 100), ("화장실", 300), ("새별오름", 600)]
    assert got["radius_m"] == 1000 and "OpenStreetMap" in got["source"]
    assert got["items"][0] == {"kind": "parking", "name": "주차장", "lat": START[0], "lng": east(100), "distance_m": 100}


def test_at_most_three_per_kind_and_one_stop_per_name():
    table = [("parking", f"주차장{i}", START[0], east(100 * i)) for i in range(1, 6)]
    table += [("bus_stop", "새별오름", START[0], east(50)), ("bus_stop", "새별오름", START[0], east(70))]  # 길 건너 같은 이름
    items = nearby.find_nearby(*START, table=table)["items"]
    assert [p["name"] for p in items if p["kind"] == "parking"] == ["주차장1", "주차장2", "주차장3"]
    stops = [p for p in items if p["kind"] == "bus_stop"]
    assert len(stops) == 1 and stops[0]["distance_m"] == 50


def test_empty_when_nothing_or_no_file(monkeypatch, tmp_path):
    assert nearby.find_nearby(*START, table=[])["items"] == []
    monkeypatch.setattr(nearby, "FILE", tmp_path / "없음.json")
    nearby.facility_table.cache_clear()
    try:
        assert nearby.find_nearby(*START)["items"] == []
    finally:
        nearby.facility_table.cache_clear()


def test_nearby_address(client, monkeypatch):
    monkeypatch.setattr(nearby, "facility_table", lambda: (("toilet", "화장실", START[0], east(200)),))
    res = client.get("/nearby", params={"lat": START[0], "lng": START[1]})
    assert res.status_code == 200
    assert res.json()["items"][0]["kind"] == "toilet"
    assert client.get("/nearby", params={"lat": 37.5, "lng": 127.0}).status_code == 422  # 서울 → 제주 밖
    assert client.get("/nearby", params={"lat": 33.3}).status_code == 422                  # lng 없음
