"""러닝 코스 코치 챗봇 주소. 로그인 없이 쓰되 기기 번호로 무료 3번·분당 횟수를 셉니다. 대화는 저장하지 않습니다. (서비스: 제주오름)

받아 넘기고 돌려주기만 합니다. 제한은 services/chat_limits.py, 코스 고르기는 services/chat.py, AI 부르기는 services/gemini.py.
본인 키(X-Gemini-Key)는 이 요청에만 쓰고 저장·기록하지 않습니다.
"""

from fastapi import APIRouter, Depends, Header, HTTPException

from deps import get_ai, get_ai_with_key
from repo import get_repo
from schemas import ChatReply, ChatRequest, ChatUsage
from services import chat_limits
from services.chat_limits import ChatLimitError

router = APIRouter(tags=["러닝 코스"])


@router.post("/chat", response_model=ChatReply)
def chat_reply(
    body: ChatRequest,
    device_id: str = Header(default="", alias="X-Device-Id"),
    own_key: str = Header(default="", alias="X-Gemini-Key"),
    repo=Depends(get_repo),
    ask=Depends(get_ai),
    ask_with_key=Depends(get_ai_with_key),
):
    request = body.model_dump()
    try:
        return chat_limits.answer(repo, request, device_id, own_key, ask, ask_with_key)
    except ChatLimitError as error:
        raise HTTPException(status_code=error.status, detail=error.detail)


@router.get("/chat/usage", response_model=ChatUsage)
def chat_usage(device_id: str = Header(default="", alias="X-Device-Id"), repo=Depends(get_repo), ask=Depends(get_ai)):
    try:
        return chat_limits.usage(repo, device_id, server_ai=ask is not None)
    except ChatLimitError as error:
        raise HTTPException(status_code=error.status, detail=error.detail)
