"""관리자 주소와 GET /me. docs/api.md "관리자 주소" 의 약속을 지키는지 확인합니다."""

import pytest

import auth
from config import settings
from schemas import User

ADMIN = {"Authorization": "Bearer token-admin"}
RUNNER = {"Authorization": "Bearer token-runner"}
ADMIN_ID, RUNNER_ID = "u-admin", "u-runner"


@pytest.fixture(autouse=True)
def fake_login(monkeypatch, repo):
    """토큰 두 개만 알아보는 가짜 로그인 + 관리자 이메일 하나. 두 사람 모두 가입(profiles)돼 있음."""
    users = {"token-admin": User(id=ADMIN_ID, email="Boss@Example.com"), "token-runner": User(id=RUNNER_ID, email="runner@example.com")}
    monkeypatch.setattr(auth, "verify_token", lambda token: users.get(token))
    monkeypatch.setattr(settings, "admin_emails", {"boss@example.com"})
    repo.add_profile(ADMIN_ID, "Boss@Example.com")
    repo.add_profile(RUNNER_ID, "runner@example.com")


ADMIN_URLS = [
    ("get", "/admin/users", None),
    ("patch", f"/admin/users/{RUNNER_ID}", {"suspended": True}),
    ("get", "/admin/oreums", None),
    ("post", "/admin/oreums", {"name": "새오름", "lat": 33.4, "lng": 126.5}),
    ("patch", "/admin/oreums/1", {"hidden": True}),
]


@pytest.mark.parametrize("method,url,body", ADMIN_URLS)
def test_admin_urls_need_login_and_admin(client, method, url, body):
    kwargs = {"json": body} if body else {}
    assert getattr(client, method)(url, **kwargs).status_code == 401
    res = getattr(client, method)(url, headers=RUNNER, **kwargs)
    assert res.status_code == 403
    assert res.json()["detail"] == "관리자만 쓸 수 있어요."


def test_me_tells_admin_and_suspended(client, repo):
    assert client.get("/me").status_code == 401
    assert client.get("/me", headers=ADMIN).json() == {"id": ADMIN_ID, "email": "Boss@Example.com", "is_admin": True, "suspended": False}
    repo.set_suspended(RUNNER_ID, True)
    me = client.get("/me", headers=RUNNER).json()
    assert me["is_admin"] is False and me["suspended"] is True


def test_suspend_and_unsuspend_user(client):
    res = client.patch(f"/admin/users/{RUNNER_ID}", json={"suspended": True}, headers=ADMIN)
    assert res.status_code == 200 and res.json()["suspended"] is True
    res = client.patch(f"/admin/users/{RUNNER_ID}", json={"suspended": False}, headers=ADMIN)
    assert res.json()["suspended"] is False
    assert client.patch("/admin/users/nobody", json={"suspended": True}, headers=ADMIN).status_code == 404


def test_admin_cannot_suspend_self(client):
    res = client.patch(f"/admin/users/{ADMIN_ID}", json={"suspended": True}, headers=ADMIN)
    assert res.status_code == 400
    assert res.json()["detail"] == "자기 자신은 정지할 수 없어요."


def test_suspended_user_cannot_write_review_but_can_delete(client):
    url = "/courses/1/reviews/mine"
    assert client.put(url, json={"rating": 4}, headers=RUNNER).status_code == 200
    client.patch(f"/admin/users/{RUNNER_ID}", json={"suspended": True}, headers=ADMIN)
    res = client.put(url, json={"rating": 5}, headers=RUNNER)
    assert res.status_code == 403
    assert "정지" in res.json()["detail"]
    assert client.delete(url, headers=RUNNER).status_code == 204
    client.patch(f"/admin/users/{RUNNER_ID}", json={"suspended": False}, headers=ADMIN)
    assert client.put(url, json={"rating": 5}, headers=RUNNER).status_code == 200


def test_user_list_search_counts_and_cursor(client, repo):
    for i in range(3):
        repo.add_profile(f"u-{i}", f"guest{i}@example.com")
    client.put("/courses/1/reviews/mine", json={"rating": 4}, headers=RUNNER)

    first = client.get("/admin/users?size=2", headers=ADMIN).json()
    assert [u["email"] for u in first["items"]] == ["Boss@Example.com", "runner@example.com"]
    assert first["items"][1]["review_count"] == 1
    assert first["next_cursor"] == "2"
    rest = client.get(f"/admin/users?size=2&cursor={first['next_cursor']}", headers=ADMIN).json()
    last = client.get(f"/admin/users?size=2&cursor={rest['next_cursor']}", headers=ADMIN).json()
    assert last["next_cursor"] is None
    emails = [u["email"] for page in (first, rest, last) for u in page["items"]]
    assert len(emails) == len(set(emails)) == 5  # 겹침·빠짐 없음

    found = client.get("/admin/users?q=GUEST", headers=ADMIN).json()
    assert len(found["items"]) == 3 and found["next_cursor"] is None


@pytest.mark.parametrize("query", ["cursor=abc", "cursor=-1", "size=0", "size=51"])
def test_bad_cursor_or_size_is_422(client, query):
    assert client.get(f"/admin/users?{query}", headers=ADMIN).status_code == 422
    assert client.get(f"/admin/oreums?{query}", headers=ADMIN).status_code == 422


def test_create_oreum_checks_required_and_jeju(client):
    def post(**body):
        return client.post("/admin/oreums", json=body, headers=ADMIN)

    assert post(name="  ", lat=33.4, lng=126.5).json()["detail"] == "이름을 적어 주세요."
    assert post(name="새오름", lng=126.5).json()["detail"] == "위도를 적어 주세요."
    seoul = post(name="남산", lat=37.55, lng=126.99)
    assert seoul.status_code == 422 and "제주 안의 위치가 아니에요" in seoul.json()["detail"]
    assert post(name="새오름", lat=33.4, lng=126.5, image_url="http://x.jpg").status_code == 422
    assert post(name="새오름", lat=33.4, lng=126.5, kind="mountain").status_code == 422
    assert post(name="가" * 41, lat=33.4, lng=126.5).status_code == 422

    res = post(name=" 새오름 ", lat=33.4, lng=126.5, ele=300)
    assert res.status_code == 201
    made = res.json()
    assert made["name"] == "새오름" and made["source"] == "admin" and made["osm_id"].startswith("admin/")
    assert made["kind"] == "peak" and made["hidden"] is False
    # 일반 사용자 주소에도 바로 나옴
    assert client.get(f"/oreums/{made['id']}").status_code == 200


def test_update_oreum_changes_only_sent_fields(client):
    res = client.patch("/admin/oreums/2", json={"name_en": "Saebyeol Oreum"}, headers=ADMIN)
    assert res.status_code == 200
    body = res.json()
    assert body["name_en"] == "Saebyeol Oreum" and body["name"] == "새별오름" and body["ele"] == 519
    # null 로 보낸 선택 칸은 지워짐
    assert client.patch("/admin/oreums/2", json={"name_en": None}, headers=ADMIN).json()["name_en"] is None
    assert client.patch("/admin/oreums/2", json={}, headers=ADMIN).status_code == 400
    assert client.patch("/admin/oreums/999", json={"name": "x"}, headers=ADMIN).status_code == 404
    assert client.patch("/admin/oreums/2", json={"lat": 35.1}, headers=ADMIN).status_code == 422


def test_hidden_oreum_leaves_public_lists_but_stays_in_admin(client):
    client.patch("/admin/oreums/2", json={"hidden": True}, headers=ADMIN)

    assert client.get("/oreums/2").status_code == 404
    assert "새별오름" not in [o["name"] for o in client.get("/oreums").json()["items"]]
    assert "새별오름" not in [o["name"] for o in client.get("/oreums/points").json()["items"]]
    admin_list = client.get("/admin/oreums", headers=ADMIN).json()["items"]
    assert next(o for o in admin_list if o["id"] == 2)["hidden"] is True
    only_hidden = client.get("/admin/oreums?hidden=true", headers=ADMIN).json()["items"]
    assert [o["id"] for o in only_hidden] == [2]

    # 다시 보이기
    client.patch("/admin/oreums/2", json={"hidden": False}, headers=ADMIN)
    assert client.get("/oreums/2").status_code == 200
