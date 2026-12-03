"""러닝 코스 주소와 계산. docs/api.md 의 약속을 지키는지 확인합니다."""

import pytest

from services.course_math import (
    circle_points,
    climb_stats,
    difficulty,
    distance_m,
    estimate_kcal,
    estimate_minutes,
    in_band,
    path_length,
    resample,
    shape_of,
)

JEJU_CITY = {"lat": 33.4996, "lng": 126.5312}  # 제주시청


# ---------- 계산 (순수 함수) ----------
def test_distance_one_degree_latitude_is_about_111km():
    assert distance_m(33.0, 126.5, 34.0, 126.5) == pytest.approx(111_195, rel=0.001)


def test_circle_points_are_radius_away_and_start_north():
    points = circle_points(33.4, 126.5, 600)
    assert len(points) == 4
    for lat, lng in points:
        assert distance_m(33.4, 126.5, lat, lng) == pytest.approx(600, rel=0.01)
    assert points[0][0] > 33.4  # 첫 점은 북쪽


def test_resample_keeps_start_end_and_step():
    path = [[126.5, 33.4], [126.5, 33.41]]  # 북쪽으로 약 1.1km
    total = path_length(path)
    samples = resample(path, 100)
    assert samples[0][0] == 0 and samples[-1][0] == pytest.approx(total)
    assert [round(d) for d, _ in samples[:3]] == [0, 100, 200]


def test_climb_stats_counts_only_uphill_and_skips_tiny_segments():
    profile = [[0, 100], [100, 110], [200, 105], [210, 115], [300, 120]]
    ascent, max_grade = climb_stats(profile)
    assert ascent == 10 + 10 + 5
    assert max_grade == 10.0  # 10m 짜리 구간(200→210)은 경사에서 뺌


def test_difficulty_rules():
    assert difficulty(5000, 30, 5) == "쉬움"
    assert difficulty(5000, 100, 30) == "쉬움"   # 20 m/km, 30% 비탈은 높이 자료 과대 추정일 수 있어 그대로
    assert difficulty(5000, 30, 40) == "보통"   # 40% 넘는 아주 가파른 곳이 있으면
    assert difficulty(5000, 110, 5) == "보통"   # 22 m/km
    assert difficulty(5000, 170, 5) == "보통"   # 34 m/km
    assert difficulty(5000, 175, 5) == "어려움"  # 35 m/km


def test_minutes_kcal_and_bands():
    assert estimate_minutes(5000, 100) == round(32.5 + 5)
    assert estimate_kcal(5000) == round(65 * 5 * 1.036)
    assert in_band(2999, "0-3") and not in_band(3000, "0-3") and in_band(3000, "3-5")
    assert in_band(25000, "10-") and in_band(1, "")


# ---------- 주소 ----------
def test_courses_list_shape_and_source(client):
    body = client.get("/courses").json()
    assert body["total"] == 4
    assert "OpenStreetMap" in body["source"]
    first = body["items"][0]
    assert "path" not in first and "profile" not in first  # 목록은 가볍게
    assert {"minutes", "kcal", "away_m", "difficulty", "via"} <= set(first)
    assert first["away_m"] is None  # 위치를 주지 않았으면 없음


def test_courses_without_position_sorted_easy(client):
    names = [c["id"] for c in client.get("/courses").json()["items"]]
    # 1km 당 오르막: 3번(5.4) < 2번(7.7) < 1번(28.6) < 4번(35.6)
    assert names == [3, 2, 1, 4]


def test_courses_near_sort_uses_position(client):
    items = client.get("/courses", params={**JEJU_CITY, "sort": "near"}).json()["items"]
    aways = [c["away_m"] for c in items]
    assert aways == sorted(aways) and all(a > 0 for a in aways)


def test_courses_band_difficulty_oreum_and_q(client):
    assert [c["id"] for c in client.get("/courses", params={"band": "0-3"}).json()["items"]] == [2]
    assert [c["id"] for c in client.get("/courses", params={"band": "10-"}).json()["items"]] == [4]
    assert client.get("/courses", params={"difficulty": "쉬움"}).json()["total"] == 2
    assert {c["id"] for c in client.get("/courses", params={"oreum_id": 1}).json()["items"]} == {1, 4}
    # 지나는 오름 이름으로도 찾음
    assert [c["id"] for c in client.get("/courses", params={"q": "아끈"}).json()["items"]] == [4]


def test_courses_sort_short_long_and_size(client):
    assert [c["id"] for c in client.get("/courses", params={"sort": "short"}).json()["items"]] == [2, 1, 3, 4]
    body = client.get("/courses", params={"sort": "long", "size": 2}).json()
    assert [c["id"] for c in body["items"]] == [4, 3] and body["total"] == 4


def test_courses_bad_query_is_rejected(client):
    assert client.get("/courses", params={"band": "1-2"}).status_code == 422
    assert client.get("/courses", params={"sort": "fast"}).status_code == 422
    assert client.get("/courses", params={"difficulty": "최고"}).status_code == 422
    assert client.get("/courses", params={"size": 0}).status_code == 422


def test_course_detail_has_path_profile_and_404(client):
    one = client.get("/courses/3", params=JEJU_CITY).json()
    assert one["name"] == "성산일출봉 둘레 코스"
    assert one["path"][0] == [126.94, 33.46] and len(one["profile"]) == 3
    assert one["away_m"] > 0 and one["minutes"] > 0
    missing = client.get("/courses/9999")
    assert missing.status_code == 404 and "detail" in missing.json()


def test_courses_carry_center_oreum_photo(client):
    items = {c["id"]: c for c in client.get("/courses").json()["items"]}
    # 1번·4번은 다랑쉬오름이 중심 → 사진과 출처가 함께 옴
    assert items[1]["image_url"].endswith("darangswi.jpg")
    assert items[4]["image_credit"] == "홍길동 · CC BY-SA 4.0"
    assert "oreum" not in items[1]  # 안쪽 자료 모양은 밖으로 내보내지 않음
    # 사진 없는 오름의 코스는 셋 다 None
    assert items[2]["image_url"] is None and items[2]["image_source_url"] is None
    detail = client.get("/courses/4").json()
    assert detail["image_source_url"].startswith("https://commons.wikimedia.org/")


def test_shape_of_keeps_ends_and_count():
    path = [[126.5 + i * 0.0001, 33.4 + (i % 7) * 0.0001] for i in range(300)]  # 300점 길
    shape = shape_of(path, 48)
    assert 46 <= len(shape) <= 49
    assert shape[0] == [round(path[0][0], 5), round(path[0][1], 5)]
    assert shape[-1] == [round(path[-1][0], 5), round(path[-1][1], 5)]
    assert shape_of(path[:5]) == [[round(x, 5), round(y, 5)] for x, y in path[:5]]  # 짧으면 그대로


def test_course_list_has_shape_but_not_path(client):
    first = client.get("/courses").json()["items"][0]
    assert len(first["shape"]) >= 2 and "path" not in first


def test_courses_carry_via_oreum_positions(client):
    items = {c["id"]: c for c in client.get("/courses").json()["items"]}
    # 잇기 코스(4번)는 지나는 오름 두 곳의 위치가 모두 옴
    assert [v["name"] for v in items[4]["via_oreums"]] == ["다랑쉬오름", "아끈다랑쉬"]
    assert items[4]["via_oreums"][1] == {"name": "아끈다랑쉬", "lat": 33.472, "lng": 126.823}
    # 둘레 코스(2번): 새별오름 하나
    assert [v["name"] for v in items[2]["via_oreums"]] == ["새별오름"]
    detail = client.get("/courses/3").json()
    assert detail["via_oreums"][0]["name"] == "성산일출봉"


def test_course_no_is_fixed_rank_from_city_hall(client):
    """고유 번호: 제주시청에서 가까운 순 1번부터, 거르기·정렬·내 위치와 상관없이 늘 같음"""
    numbers = {c["id"]: c["no"] for c in client.get("/courses").json()["items"]}
    assert numbers == {2: 1, 1: 2, 4: 3, 3: 4}  # 새별(약 21km) → 다랑쉬 → 다랑쉬·아끈 → 성산
    by_short = client.get("/courses", params={"sort": "short"}).json()["items"]
    assert {c["id"]: c["no"] for c in by_short} == numbers
    near_seongsan = client.get("/courses", params={"lat": 33.46, "lng": 126.94}).json()["items"]
    assert near_seongsan[0]["id"] == 3 and near_seongsan[0]["no"] == 4  # 맨 위여도 번호는 그대로
    hard = client.get("/courses", params={"difficulty": "어려움"}).json()["items"]
    assert [c["no"] for c in hard] == [3]
    assert client.get("/courses/3").json()["no"] == 4


def test_courses_by_ids_for_my_courses(client):
    """내 코스: ids 로 고른 코스만, 없는 id 는 무시, 숫자가 아니면 422"""
    body = client.get("/courses", params={"ids": "3,1,999"}).json()
    assert {c["id"] for c in body["items"]} == {1, 3}
    assert body["total"] == 2
    assert client.get("/courses", params={"ids": "1,x"}).status_code == 422
    assert client.get("/courses", params={"ids": ""}).json()["total"] == 4  # 비면 전체


def test_courses_sort_by_no_and_name(client):
    """번호 순은 no 작은 것부터, 가나다 순은 코스 이름 순"""
    by_no = client.get("/courses", params={"sort": "no"}).json()["items"]
    assert [c["id"] for c in by_no] == [2, 1, 4, 3]
    by_name = client.get("/courses", params={"sort": "name"}).json()["items"]
    assert [c["name"] for c in by_name] == sorted(c["name"] for c in by_name)
    assert [c["id"] for c in by_name] == [4, 1, 2, 3]  # 다랑쉬오름 · … → 다랑쉬오름 둘레 → 새별 → 성산


def test_courses_fav_on_top_keeps_sort_in_both_groups(client):
    """즐겨찾기 코스는 맨 위, 위 묶음·아래 묶음 각각 안에서는 고른 정렬 그대로"""
    plain = [c["id"] for c in client.get("/courses", params={"sort": "easy"}).json()["items"]]
    assert plain == [3, 2, 1, 4]
    pinned = [c["id"] for c in client.get("/courses", params={"sort": "easy", "fav": "4,1"}).json()["items"]]
    assert pinned == [1, 4, 3, 2]  # fav 를 준 순서가 아니라 정렬 순서(1 이 4 보다 완만)
    by_no = [c["id"] for c in client.get("/courses", params={"sort": "no", "fav": "3"}).json()["items"]]
    assert by_no == [3, 2, 1, 4]
    # 거르기에 맞지 않는 즐겨찾기는 나오지 않음
    hard = client.get("/courses", params={"difficulty": "쉬움", "fav": "4"}).json()["items"]
    assert [c["id"] for c in hard] == [3, 2]
    assert client.get("/courses", params={"fav": "1,x"}).status_code == 422
