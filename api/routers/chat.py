"""러닝 코스 코치 챗봇 주소. 누구나 쓸 수 있고, 대화는 저장하지 않습니다. (서비스: 제주오름)

받아 넘기고 돌려주기만 합니다. 조건 읽기·코스 고르기는 services/chat.py, AI 부르기는 services/gemini.py.
"""

from fastapi import APIRouter, Depends

from deps import get_ai
from repo import get_repo
from schemas import ChatReply, ChatRequest
from services import chat

router = APIRouter(tags=["러닝 코스"])


@router.post("/chat", response_model=ChatReply)
def chat_reply(body: ChatRequest, repo=Depends(get_repo), ask=Depends(get_ai)):
    history = [turn.model_dump() for turn in body.history]
    return chat.reply(repo, body.message, history, body.lat, body.lng, ask)
