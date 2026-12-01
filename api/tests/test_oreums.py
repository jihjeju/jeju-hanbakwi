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
