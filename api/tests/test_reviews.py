"""코스 별점 후기와 별점 순 정렬. docs/api.md "코스 별점 후기" 의 약속을 지키는지 확인합니다."""

import pytest

import auth
from schemas import User

ALICE = {"Authorization": "Bearer token-alice"}
BOB = {"Authorization": "Bearer token-bob"}


@pytest.fixture(autouse=True)
def fake_login(monkeypatch):
    """진짜 Supabase 대신 토큰 두 개만 알아보는 가짜 확인."""
    users = {"token-alice": User(id="u-alice", email="a@example.com"), "token-bob": User(id="u-bob")}
    monkeypatch.setattr(auth, "verify_token", lambda token: users.get(token))


def put(client, course_id, headers, **body):
    return client.put(f"/courses/{course_id}/reviews/mine", json=body, headers=headers)


def test_write_needs_login(client):
    assert put(client, 1, {}, rating=4).status_code == 401
    assert put(client, 1, {"Authorization": "Bearer wrong"}, rating=4).status_code == 401
    assert client.delete("/courses/1/reviews/mine").status_code == 401


def test_rating_must_be_half_steps_between_0_and_5(client):
    for ok in (0, 0.5, 3.5, 5):
        assert put(client, 1, ALICE, rating=ok).status_code == 200
    for bad in (-0.5, 5.5, 4.3, 2.25):
        assert put(client, 1, ALICE, rating=bad).status_code == 422
    assert put(client, 1, ALICE, rating=4, body="가" * 501).status_code == 422
    assert put(client, 1, ALICE, rating=4, nickname="가" * 21).status_code == 422
    assert put(client, 999, ALICE, rating=4).status_code == 404


def test_one_review_per_person_and_rewrite_overwrites(client, repo):
    first = put(client, 1, ALICE, rating=3, body="  처음  ", nickname="").json()
    assert first["rating"] == 3 and first["body"] == "처음" and first["nickname"] == "러너" and first["mine"]
    again = put(client, 1, ALICE, rating=4.5, body="다시", nickname="새별러너").json()
    assert again["id"] == first["id"] and again["rating"] == 4.5
    assert len(repo.reviews) == 1
    assert "user_id" not in again and "email" not in again  # 사용자 정보는 내보내지 않음


def test_list_shows_stats_and_my_review(client):
    put(client, 1, ALICE, rating=4, body="좋아요")
    put(client, 1, BOB, rating=5)
    anyone = client.get("/courses/1/reviews").json()
    assert anyone["total"] == 2 and anyone["review_count"] == 2 and anyone["rating_avg"] == 4.5
    assert anyone["mine"] is None and not any(r["mine"] for r in anyone["items"])
    alice = client.get("/courses/1/reviews", headers=ALICE).json()
    assert alice["mine"]["body"] == "좋아요"
    assert [r["mine"] for r in alice["items"]] == [r["nickname"] == "러너" and r["rating"] == 4 for r in alice["items"]]
    # 틀린 토큰이어도 목록은 보임(mine 만 비어 있음)
    assert client.get("/courses/1/reviews", headers={"Authorization": "Bearer wrong"}).json()["mine"] is None
    assert client.get("/courses/999/reviews").status_code == 404


def test_delete_only_removes_my_review(client):
    put(client, 2, ALICE, rating=2)
    put(client, 2, BOB, rating=4)
    assert client.delete("/courses/2/reviews/mine", headers=ALICE).status_code == 204
    left = client.get("/courses/2/reviews").json()
    assert left["total"] == 1 and left["items"][0]["rating"] == 4
    assert client.delete("/courses/2/reviews/mine", headers=ALICE).status_code == 204  # 없어도 204


def test_courses_carry_rating_and_sort_by_rating(client):
    put(client, 3, ALICE, rating=4)
    put(client, 3, BOB, rating=5)  # 4.5 (2개)
    put(client, 1, ALICE, rating=4.5)  # 4.5 (1개)
    put(client, 2, ALICE, rating=2)
    items = client.get("/courses", params={"sort": "rating"}).json()["items"]
    assert [c["id"] for c in items] == [3, 1, 2, 4]  # 같은 평균이면 후기 많은 쪽, 후기 없는 4 는 맨 뒤
    assert items[0]["rating_avg"] == 4.5 and items[0]["review_count"] == 2
    assert items[-1]["rating_avg"] is None and items[-1]["review_count"] == 0
    detail = client.get("/courses/3").json()
    assert detail["rating_avg"] == 4.5 and detail["review_count"] == 2
    pinned = client.get("/courses", params={"sort": "rating", "fav": "4,2"}).json()["items"]
    assert [c["id"] for c in pinned] == [2, 4, 3, 1]


def test_courses_still_listed_when_review_table_missing(client, repo, monkeypatch):
    """후기 표를 아직 만들지 않은 DB 여도 코스 목록·상세는 나옴(후기 없음으로)"""
    def broken():
        raise RuntimeError("relation course_review_stats does not exist")
    monkeypatch.setattr(repo, "review_stats", broken)
    items = client.get("/courses", params={"sort": "rating"}).json()["items"]
    assert len(items) == 4 and all(c["rating_avg"] is None for c in items)
    assert client.get("/courses/1").json()["review_count"] == 0
