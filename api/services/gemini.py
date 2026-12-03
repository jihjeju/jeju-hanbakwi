"""Gemini 에게 묻고 JSON 답을 받아 오는 곳. AI 를 부르는 코드는 이 파일에만 둡니다.

키는 api/.env 의 GEMINI_API_KEY 에서만 읽습니다(화면은 AI 를 직접 부르지 않음).
테스트는 이 함수를 부르지 않고, 주소에 가짜 함수를 끼웁니다(deps.get_ai).
"""

import json
import logging
import re

from config import settings

log = logging.getLogger("gemini")

# 한 번 묻고 기다리는 최대 시간(밀리초). 넘으면 가벼운 모델로 한 번 더, 그래도 안 되면 챗봇은 규칙 답으로 넘어갑니다.
# 제한이 없으면 AI 가 멈췄을 때 배포 환경의 응답 시간 제한에 걸려 아무 답도 못 줍니다.
# (챗봇은 두 번 묻고, 한 번마다 주 모델 + 가벼운 모델이라 가장 길게 약 2 × (12 + 12)초)
AI_TIMEOUT_MS = 12_000


def extract_json(text: str) -> dict:
    """AI 답에서 JSON 부분만 꺼냅니다. (```json 같은 장식이 붙어 와도 되게)"""
    match = re.search(r"\{.*\}", text or "", re.DOTALL)
    if not match:
        raise ValueError("AI 답에 JSON 이 없습니다.")
    data = json.loads(match.group(0))
    if not isinstance(data, dict):
        raise ValueError("AI 답이 JSON 객체가 아닙니다.")
    return data


def ask_json(system: str, prompt: str, api_key: str = "") -> dict:
    """system(역할·규칙)과 prompt(질문)를 주고 JSON 객체 하나를 받아 옵니다. 실패하면 예외.

    주 모델이 붐비면(503·시간 초과 — 무료 키에서 자주 생김) 가벼운 모델로 한 번 더 묻습니다.
    api_key 를 주면(사용자 본인 키) 서버 키 대신 그 키로 묻습니다. 키는 어디에도 남기지 않습니다.
    """
    key = api_key or settings.gemini_api_key
    main, fallback = settings.gemini_model, settings.gemini_fallback_model
    if not fallback or fallback == main:
        return _ask_model(main, system, prompt, key)
    try:
        return _ask_model(main, system, prompt, key)
    except Exception as error:
        # 오류 글에 키가 섞여 나올 수 있어 키 부분은 가립니다.
        log.warning("Gemini %s 실패, %s 로 한 번 더: %s", main, fallback, str(error)[:200].replace(key, "***"))
        return _ask_model(fallback, system, prompt, key)


def _ask_model(model: str, system: str, prompt: str, key: str) -> dict:
    from google import genai  # 키가 없는 환경(테스트)에서는 불러오지도 않게 함수 안에서 import
    from google.genai import types

    client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=AI_TIMEOUT_MS))
    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=system,
            response_mime_type="application/json",  # 설명 없이 JSON 만 돌려 달라고 함
            temperature=0.3,
            # 깊이 생각하는 정도를 낮춰 응답을 빠르게 합니다. (서버 함수에는 응답 시간 제한이 있습니다)
            thinking_config=types.ThinkingConfig(thinking_level="low"),
        ),
    )
    return extract_json(response.text or "")
