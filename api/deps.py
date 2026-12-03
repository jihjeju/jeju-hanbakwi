"""주소(라우터)들이 함께 쓰는 "주입할 것"들. (의존성 주입)

FastAPI 의 Depends(...) 에 넣는 함수입니다. 주소는 "무엇이 필요한지"만 적고,
실제로 무엇을 줄지는 여기서 정합니다. 그래서 테스트에서는 가짜로 바꿔 끼울 수 있습니다.

  DB  → repo.get_repo
  AI  → get_ai (서버 키, 없으면 None — 챗봇은 규칙으로만 답함)
        get_ai_with_key (사용자 본인 키로 묻는 함수를 만드는 함수)

앞으로 주소들이 함께 쓸 것이 생기면 여기에 함수를 더합니다.
"""

from functools import partial

from config import settings
from services.gemini import ask_json


def get_ai():
    return ask_json if settings.gemini_api_key else None


def get_ai_with_key():
    return lambda key: partial(ask_json, api_key=key)
