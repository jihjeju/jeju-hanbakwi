"""GET /courses 의 커서 나눠 받기. docs/api.md "GET /courses" 의 약속을 지키는지 확인합니다."""

import pytest


def walk(client, query: str, size: int) -> list[list[dict]]:
    """처음엔 cursor 없이, 다음부터는 next_cursor 를 그대로 붙여 끝(null)까지 받습니다."""
    pages, cursor = [], None
    while True:
        url = f"/courses?{query}&size={size}" + (f"&cursor={cursor}" if cursor else "")
        body = client.get(url).json()
        pages.append(body)
        cursor = body["next_cursor"]
        if cursor is None:
            return pages
        assert len(pages) < 20, "끝나지 않음"


@pytest.mark.parametrize("sort", ["near", "easy", "short", "long", "no", "name", "rating"])
def test_walking_all_pages_matches_total_without_overlap(client, sort):
    whole = client.get(f"/courses?sort=near&size=200&sort={sort}").json()
    pages = walk(client, f"sort={sort}", size=1)
    ids = [c["id"] for p in pages for c in p["items"]]
    assert len(ids) == len(set(ids)) == whole["total"]  # 겹침·빠짐 없음
    assert ids == [c["id"] for c in whole["items"]]  # 한 번에 받은 순서와 같음
    assert all(p["total"] == whole["total"] for p in pages)


def test_first_page_has_cursor_and_last_page_has_null(client):
    first = client.get("/courses?size=2").json()
    assert len(first["items"]) == 2 and first["next_cursor"] == "2"
    everything = client.get("/courses?size=200").json()
    assert everything["next_cursor"] is None


def test_next_pages_keep_the_same_filters(client):
    # "오름" 이 이름에 든 코스만 — 이어지는 묶음도 같은 조건이어야 함
    pages = walk(client, "q=%EC%98%A4%EB%A6%84&difficulty=%EC%89%AC%EC%9B%80", size=1)
    items = [c for p in pages for c in p["items"]]
    assert items and all("오름" in c["name"] and c["difficulty"] == "쉬움" for c in items)
    assert len(items) == pages[0]["total"]


def test_fav_order_stays_across_pages(client):
    pages = walk(client, "sort=no&fav=3", size=1)
    assert pages[0]["items"][0]["id"] == 3  # 즐겨찾기가 첫 묶음 맨 위
    ids = [c["id"] for p in pages for c in p["items"]]
    assert ids.count(3) == 1


@pytest.mark.parametrize("query", ["cursor=abc", "cursor=-2", "cursor=1.5", "size=0", "size=201"])
def test_bad_cursor_or_size_is_422(client, query):
    assert client.get(f"/courses?{query}").status_code == 422


def test_cursor_past_the_end_is_empty(client):
    body = client.get("/courses?cursor=999&size=20").json()
    assert body["items"] == [] and body["next_cursor"] is None
