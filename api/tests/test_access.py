"""코스 출입 상태: 공고 · OSM · 사람 확인 근거로만 바뀌고, 조심해야 할 상태가 이김"""

from datetime import date

from services import access
from services.access import course_access
from check_osm_access import Index, check


def test_no_evidence_is_unchecked():
    assert course_access({"via": ["새별오름"], "osm_access": []}) == {"access": "확인 안 됨", "access_notes": []}


def test_notices_by_oreum_name_and_until_date():
    before = course_access({"via": ["도너리오름"]}, today=date(2026, 12, 31))
    assert before["access"] == "출입 금지"
    assert before["access_notes"][0]["source"].startswith("https://")
    after = course_access({"via": ["도너리오름"]}, today=date(2027, 1, 1))  # 기한이 지나면 근거에서 빠짐
    assert after["access"] == "확인 안 됨"
    assert course_access({"via": ["물찻오름"]}, today=date(2030, 1, 1))["access"] == "출입 금지"  # 별도 고시까지
    assert course_access({"via": ["백약이오름"]})["access"] == "일부 통제"
    assert course_access({"via": ["문석이오름"]})["access"] == "사유지 주의"


def test_osm_private_only_when_long_enough_and_worst_wins():
    short = course_access({"via": ["새별오름"], "osm_access": [{"kind": "private", "meters": 80}]})
    assert short["access"] == "확인 안 됨"
    both = course_access({"via": ["백약이오름"], "osm_access": [{"kind": "private", "meters": 160}]})
    assert both["access"] == "사유지 주의"  # 일부 통제보다 조심해야 할 상태가 앞
    assert [n["source"] for n in both["access_notes"]][0] == "OpenStreetMap"
    assert len(both["access_notes"]) == 2


def test_verified_course(monkeypatch):
    monkeypatch.setitem(access.VERIFIED, "loop:test/1", ("공식 둘레길", "https://example.org", "2026-12-03"))
    assert course_access({"key": "loop:test/1", "via": ["새별오름"]})["access"] == "확인됨"
    closed = course_access({"key": "loop:test/1", "via": ["물찻오름"]})
    assert closed["access"] == "출입 금지"  # 확인했어도 휴식년제가 이김


def test_osm_check_counts_meters_near_private_way():
    # 북쪽으로 곧게 가는 막힌 길 하나, 그 길 위를 따라가는 코스 → 약 200m 지남
    way = {"tags": {"highway": "track", "access": "private"},
           "geometry": [{"lat": 33.40, "lon": 126.50}, {"lat": 33.402, "lon": 126.50}]}
    found = check([[126.50, 33.40], [126.50, 33.402], [126.51, 33.402]], Index([way]))
    assert found and found[0]["kind"] == "private"
    assert 180 <= found[0]["meters"] <= 260
    assert check([[126.52, 33.40], [126.53, 33.40]], Index([way])) == []  # 멀리 떨어진 길


def test_api_access_field_and_filter(client, repo):
    repo.courses[2]["osm_access"] = [{"kind": "private", "meters": 160}]  # 성산일출봉 둘레(id 3)
    items = client.get("/courses", params={"size": 10}).json()["items"]
    by_id = {c["id"]: c for c in items}
    assert by_id[3]["access"] == "사유지 주의" and by_id[3]["access_notes"][0]["checked"] == access.OSM_CHECKED
    assert by_id[1]["access"] == "확인 안 됨" and "key" not in by_id[1] and "osm_access" not in by_id[1]
    body = client.get("/courses", params={"access": "확인됨,확인 안 됨"}).json()
    assert body["total"] == 3
    assert client.get("/courses/3").json()["access"] == "사유지 주의"
    assert client.get("/courses", params={"access": "열림"}).status_code == 422
