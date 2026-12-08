"""짧게 줄인 코스(왕복) — docs/api.md "GET /courses/{id}/short" 의 약속을 지키는지 확인합니다."""

import pytest

from services.course_math import cut_path, cut_profile, distance_m, out_and_back, path_length, reverse_course
from services.courses import short_options, short_version

DEG_1KM = 1000 / 111_195  # 위도 1km 만큼의 도(°)


def square_loop(lat=33.40, lng=126.50):
    """한 변 약 1km 네모 한 바퀴(북 → 동 → 남 → 서, 약 4km)"""
    dlng = DEG_1KM / 0.8348  # 위도 33.4° 에서 경도 1km
    return [[lng, lat], [lng, lat + DEG_1KM], [lng + dlng, lat + DEG_1KM], [lng + dlng, lat], [lng, lat]]


def hill_first_profile(total=4000):
    """처음 1km 에 높이 100m 언덕을 넘고(오르막 100m), 나머지는 평평 — 반대 방향으로 가면 처음이 평평"""
    out = []
    for d in range(0, total + 1, 100):
        e = 100 - abs(d - 500) / 5 if d <= 1000 else 0
        out.append([d, e])
    return out


def loop_course(**extra):
    path = square_loop()
    total = round(path_length(path))
    return {"path": path, "profile": hill_first_profile(total), "distance_m": total} | extra


# ---------- 계산 (순수 함수) ----------
def test_cut_path_keeps_start_and_length():
    path = square_loop()
    cut = cut_path(path, 1500)
    assert cut[0] == path[0]
    assert path_length(cut) == pytest.approx(1500, abs=1)
    assert path_length(cut_path(path, 99_999)) == pytest.approx(path_length(path))  # 길보다 길면 끝까지


def test_cut_profile_fills_end_height():
    profile = [[0, 100], [100, 110], [200, 100]]
    assert cut_profile(profile, 150) == [[0, 100], [100, 110], [150, 105]]


def test_reverse_course_recounts_distance():
    path, profile = reverse_course([[1, 1], [2, 2]], [[0, 10], [100, 30]])
    assert path == [[2, 2], [1, 1]] and profile == [[0, 30], [100, 10]]


def test_out_and_back_returns_to_start():
    path, profile = out_and_back(square_loop(), hill_first_profile(), 3000)
    assert path[0] == path[-1]  # 출발점 = 도착점
    assert path_length(path) == pytest.approx(3000, abs=2)
    assert profile[-1][0] == pytest.approx(3000, abs=2)
    assert profile[0][1] == profile[-1][1]  # 같은 길로 돌아와 높이도 같음
    # 되돌아오는 길은 가는 길과 같은 자리 (반환점 이후 점이 앞 점들을 거꾸로 지남)
    middle = len(path) // 2
    assert distance_m(path[middle - 1][1], path[middle - 1][0], path[middle + 1][1], path[middle + 1][0]) < 1


def test_short_version_picks_gentler_direction():
    v = short_version(loop_course(), 2)
    # 원래 방향은 처음 1km 언덕을 넘었다 돌아와 오르막 약 200m, 반대 방향은 평평 → 반대 방향을 고름
    assert v["ascent_m"] == 0 and v["difficulty"] == "쉬움"
    assert v["distance_m"] == pytest.approx(2000, abs=2)
    assert v["path"][0] == v["path"][-1] and len(v["shape"]) >= 2


def test_short_options_only_clearly_shorter_kms():
    course = loop_course()  # 약 4km
    kms = [o["km"] for o in short_options(course)]
    assert kms == [1, 2, 3]  # 3.4km(85%) 보다 짧은 것만
    first = short_options(course)[0]
    assert set(first) == {"km", "distance_m", "ascent_m", "max_grade", "difficulty", "minutes", "kcal"}


# ---------- 주소 ----------
@pytest.fixture
def long_repo(repo):
    """가짜 코스 3번(성산일출봉)의 길을 4km 네모 한 바퀴로 바꿔, 줄일 거리가 넉넉하게"""
    course = next(c for c in repo.courses if c["id"] == 3)
    course.update(loop_course())
    return repo


def test_course_detail_has_short_options(client, long_repo):
    one = client.get("/courses/3").json()
    assert one["short_km"] is None
    assert [o["km"] for o in one["short_options"]] == [1, 2, 3]


def test_short_course_shape_and_numbers(client, long_repo):
    res = client.get("/courses/3/short", params={"km": 2, "lat": 33.4996, "lng": 126.5312})
    assert res.status_code == 200
    short = res.json()
    assert short["id"] == 3 and short["name"] == "성산일출봉 둘레 코스"  # 원래 코스 그대로
    assert short["short_km"] == 2 and short["short_options"] == []
    assert short["distance_m"] == pytest.approx(2000, abs=2)
    assert short["path"][0] == short["path"][-1]
    assert short["minutes"] > 0 and short["kcal"] > 0 and short["away_m"] > 0
    # 상세의 후보와 같은 숫자
    option = next(o for o in client.get("/courses/3").json()["short_options"] if o["km"] == 2)
    assert {k: short[k] for k in option if k != "km"} == {k: v for k, v in option.items() if k != "km"}


def test_short_course_rejects_long_km_and_missing(client, long_repo):
    too_long = client.get("/courses/3/short", params={"km": 4})
    assert too_long.status_code == 422 and "짧은" in too_long.json()["detail"]
    assert client.get("/courses/3/short").status_code == 422  # km 없음
    assert client.get("/courses/3/short", params={"km": 0}).status_code == 422
    assert client.get("/courses/9999/short", params={"km": 2}).status_code == 404
