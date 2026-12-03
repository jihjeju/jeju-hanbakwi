"""코치 챗봇 사용량 제한 (일). 주소 파일(routers/chat.py)은 answer · usage 만 부릅니다.

로그인이 아직 없어 "기기 번호"(화면이 처음 한 번 만든 무작위 번호, 헤더 X-Device-Id)마다 셉니다.
  - 무료: 서버 키로 AI 답(mode ai)을 FREE_USES 번까지. 다 쓰면 본인 키(헤더 X-Gemini-Key)가 있어야 함 → 402
  - 분당: 기기마다 1분에 PER_MINUTE 번까지 (본인 키를 써도 같음) → 429
본인 키는 그 요청에만 쓰고 저장하지 않습니다. DB 는 repo.get_chat_usage · save_chat_usage 로만 다룹니다.
"""

import re
from datetime import datetime, timedelta, timezone
from typing import Callable

from services import chat
from services.chat import Ask

FREE_USES = 3
PER_MINUTE = 5
WINDOW = timedelta(minutes=1)

DEVICE_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")
GEMINI_KEY = re.compile(r"^[A-Za-z0-9_\-.]{10,200}$")  # 모양만 봄. 진짜 키인지는 Gemini 가 판단

FREE_USED_UP = "무료 3번을 다 썼어요. 본인 Gemini 키를 넣으면 계속 쓸 수 있어요."
TOO_FAST = f"잠깐만요! 1분에 {PER_MINUTE}번까지 물어볼 수 있어요. 잠시 후 다시 보내 주세요."
BAD_DEVICE = "기기 번호(X-Device-Id)가 없거나 모양이 틀려요."
BAD_KEY = "Gemini 키 모양이 아니에요. 키를 다시 확인해 주세요."
OWN_KEY_FAILED = "입력한 키로 AI 를 부르지 못해 간단 추천으로 답했어요. 키가 맞는지 확인해 주세요."


class ChatLimitError(Exception):
    """제한에 걸림. 주소 파일이 status 와 detail 로 오류 응답을 만듭니다."""

    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail


def check_device(device_id: str) -> str:
    device_id = (device_id or "").strip()
    if not DEVICE_ID.match(device_id):
        raise ChatLimitError(400, BAD_DEVICE)
    return device_id


def empty_row(device_id: str, now: datetime) -> dict:
    return {"device_id": device_id, "used": 0, "minute_start": now.isoformat(), "minute_count": 0}


def parse_time(value) -> datetime:
    if isinstance(value, datetime):
        return value
    return datetime.fromisoformat(str(value).replace("Z", "+00:00"))


def count_minute(row: dict, now: datetime) -> dict:
    """분당 횟수를 하나 더한 새 줄 (순수 함수). 1분이 지났으면 새로 셉니다. 넘으면 ChatLimitError(429)."""
    start = parse_time(row["minute_start"])
    if now - start >= WINDOW:
        row = row | {"minute_start": now.isoformat(), "minute_count": 0}
    if row["minute_count"] >= PER_MINUTE:
        raise ChatLimitError(429, TOO_FAST)
    return row | {"minute_count": row["minute_count"] + 1}


def free_left(row: dict | None) -> int:
    return max(0, FREE_USES - (row or {}).get("used", 0))


def usage(repo, device_id: str, server_ai: bool) -> dict:
    """GET /chat/usage — 이 기기의 남은 무료 횟수"""
    row = repo.get_chat_usage(check_device(device_id))
    return {"free_total": FREE_USES, "free_left": free_left(row), "ai": "ai" if server_ai else "rule"}


def answer(
    repo,
    request: dict,
    device_id: str,
    own_key: str,
    server_ask: Ask | None,
    ask_with_key: Callable[[str], Ask],
    now: datetime | None = None,
) -> dict:
    """POST /chat — 제한을 확인하고 chat.reply 로 답한 뒤 사용량을 적습니다.

    request: {"message", "history", "lat", "lng"} / server_ask: 서버 키로 묻는 함수(키가 없으면 None)
    ask_with_key: 본인 키 → 그 키로 묻는 함수
    """
    now = now or datetime.now(timezone.utc)
    device_id = check_device(device_id)
    own_key = (own_key or "").strip()
    if own_key and not GEMINI_KEY.match(own_key):
        raise ChatLimitError(400, BAD_KEY)

    row = repo.get_chat_usage(device_id) or empty_row(device_id, now)
    row = count_minute(row, now)  # 분당 제한은 모든 질문에 (본인 키·규칙 답도)

    if own_key:
        ask = ask_with_key(own_key)
    elif server_ask and free_left(row) <= 0:
        repo.save_chat_usage(row)  # 거절한 질문도 분당 횟수에는 넣음(마구 누르기 방지)
        raise ChatLimitError(402, FREE_USED_UP)
    else:
        ask = server_ask  # 서버 키가 없으면 None → 규칙 답

    reply = chat.reply(repo, request["message"], request["history"], request.get("lat"), request.get("lng"), ask)

    if not own_key and server_ask and reply["mode"] == "ai":
        row = row | {"used": row["used"] + 1}  # 서버 키로 AI 답을 받았을 때만 무료 횟수를 씀
    repo.save_chat_usage(row | {"updated_at": now.isoformat()})

    notice = OWN_KEY_FAILED if own_key and reply["mode"] == "rule" else ""
    return reply | {
        "usage": {"free_total": FREE_USES, "free_left": free_left(row), "own_key": bool(own_key)},
        "notice": notice,
    }
