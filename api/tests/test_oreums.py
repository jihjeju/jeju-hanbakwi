"""오름 주소. docs/api.md 의 약속을 지키는지 확인합니다."""


def test_oreums_all_sorted_with_source(client):
    body = client.get("/oreums").json()
    assert body["total"] == 4
    assert [o["name"] for o in body["items"]] == ["다랑쉬오름", "새별오름", "성산일출봉", "아끈다랑쉬"]
    assert "OpenStreetMap" in body["source"]
    first = body["items"][0]
    assert set(first) == {"id", "osm_id", "name", "name_en", "lat", "lng", "ele", "kind",
                          "image_url", "image_credit", "image_source_url"}


def test_oreums_search_by_name(client):
    body = client.get("/oreums", params={"q": "다랑쉬"}).json()
    assert [o["name"] for o in body["items"]] == ["다랑쉬오름", "아끈다랑쉬"]
    assert body["total"] == 2
    # 앞뒤 빈칸은 무시
    assert client.get("/oreums", params={"q": "  새별 "}).json()["total"] == 1


def test_oreums_search_too_long_is_rejected(client):
    assert client.get("/oreums", params={"q": "가" * 31}).status_code == 422


def test_oreum_detail_and_404(client):
    one = client.get("/oreums/3").json()
    assert one["name"] == "성산일출봉" and one["ele"] == 182
    missing = client.get("/oreums/9999")
    assert missing.status_code == 404
    assert "detail" in missing.json()


def test_oreums_only_with_courses(client):
    # 가짜 코스는 다랑쉬오름·새별오름·성산일출봉·아끈다랑쉬를 지남 → 4곳 모두
    body = client.get("/oreums", params={"has_course": "true"}).json()
    assert body["total"] == 4
    # 이름 검색과 함께
    assert [o["name"] for o in client.get("/oreums", params={"has_course": "true", "q": "다랑쉬"}).json()["items"]] == ["다랑쉬오름", "아끈다랑쉬"]


def test_oreums_has_course_excludes_oreums_without_course(client, repo):
    repo.courses = [c for c in repo.courses if c["id"] == 2]  # 새별오름 코스만 남김
    names = [o["name"] for o in client.get("/oreums", params={"has_course": "true"}).json()["items"]]
    assert names == ["새별오름"]


def test_oreum_points_only_oreums_on_courses(client):
    # 오름 도장 지도: 번호·이름·위치만, 이름순. "/oreums/{id}" 에 가로채이지 않아야 함
    res = client.get("/oreums/points")
    assert res.status_code == 200
    body = res.json()
    assert [o["name"] for o in body["items"]] == ["다랑쉬오름", "새별오름", "성산일출봉", "아끈다랑쉬"]
    assert body["total"] == 4
    assert "OpenStreetMap" in body["source"]
    assert set(body["items"][0]) == {"id", "name", "lat", "lng"}


def test_oreum_points_skip_far_oreum_with_same_name(client, repo):
    # 같은 이름의 먼 오름은 이름만 보는 has_course 에는 들어가지만, 도장 지도의 점에는 들어가지 않음
    repo.oreums.append({**repo.oreums[1], "id": 99, "osm_id": "node/99", "lat": 33.25, "lng": 126.56})
    assert client.get("/oreums", params={"has_course": "true"}).json()["total"] == 5
    points = client.get("/oreums/points").json()["items"]
    assert [o["id"] for o in points if o["name"] == "새별오름"] == [2]


def test_oreum_points_match_course_via_oreums(client):
    # 화면이 코스의 via_oreums 와 이름+위치로 맞춰 보므로 위치가 똑같아야 함
    points = {(o["name"], o["lat"], o["lng"]) for o in client.get("/oreums/points").json()["items"]}
    for c in client.get("/courses", params={"size": 200}).json()["items"]:
        for v in c["via_oreums"]:
            assert (v["name"], v["lat"], v["lng"]) in points


def test_oreum_points_exclude_oreums_without_course(client, repo):
    repo.courses = [c for c in repo.courses if c["id"] == 2]  # 새별오름 코스만 남김
    assert [o["name"] for o in client.get("/oreums/points").json()["items"]] == ["새별오름"]
