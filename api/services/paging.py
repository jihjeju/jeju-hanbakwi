"""커서로 나눠 받기(커서 페이지네이션). 목록 주소들이 함께 씁니다. — docs/api.md "관리자 주소", "GET /courses"

- 화면은 처음에 cursor 없이 부르고, 다음부터는 앞 응답의 next_cursor 를 그대로 돌려보냅니다.
- next_cursor 는 "다음 묶음이 시작하는 자리"를 글자로 적은 것입니다. 화면은 뜻을 풀지 않습니다.
  (글자로 주는 까닭: 나중에 "마지막 번호" 같은 다른 방식으로 바꿔도 화면은 고칠 필요가 없게)
- 끝이면 next_cursor 는 None(null) 입니다. "다음이 있는지"는 하나 더 받아 보고 정합니다(전체 개수를 세지 않음).
"""

from collections.abc import Callable


class CursorError(ValueError):
    """엉뚱한 cursor → 주소에서 422 로 바꿉니다."""


def start_of(cursor: str | None) -> int:
    if cursor is None or cursor == "":
        return 0
    if not cursor.isdigit() or len(cursor) > 9:
        raise CursorError("cursor 는 앞 응답의 next_cursor 를 그대로 보내 주세요.")
    return int(cursor)


def page_of(fetch: Callable[[int, int], list], cursor: str | None, size: int) -> dict:
    """fetch(start, limit) 로 size+1 개를 받아 보고, 넘치면 다음 cursor 를 만듭니다."""
    start = start_of(cursor)
    rows = fetch(start, size + 1)
    has_more = len(rows) > size
    return {"items": rows[:size], "next_cursor": str(start + size) if has_more else None}
