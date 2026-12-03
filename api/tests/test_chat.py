"""러닝 코스 코치 챗봇(POST /chat)과 /status. docs/api.md 의 약속을 지키는지 확인합니다.

진짜 Gemini 는 부르지 않습니다. deps.get_ai 를 가짜 함수로 바꿔 끼워 AI 답을 흉내 냅니다.
"""

import pytest

import main
from config import settings
from deps import get_ai
from services.chat import CONDITION_PROMPT, clean_conditions, is_rainy, minutes_text, read_minutes, rule_conditions
from tests.fakes import make_course

ASK = "초보인데 1시간 안쪽, 제주시 근처, 오르막 적은 코스"
DEV = {"X-Device-Id": "test-device-0001"}  # 기기 번호 (로그인 대신 무료 횟수를 셈)


class FakeAi:
    """조건 읽기·고르기 두 번의 질문에 정해 둔 답을 돌려주고, 받은 질문을 기억합니다."""

    def __init__(self, conditions=None, picks=None, answer="이 코스들을 추천해요.", fail=False):
        self.conditions = conditions or {}
        self.picks = picks or []
        self.answer = answer
        self.fail = fail
        self.prompts: list[str] = []

    def __call__(self, system: str, prompt: str) -> dict:
        self.prompts.append(prompt)
        if self.fail:
            raise TimeoutError("AI 가 답하지 않음")
        if system == CONDITION_PROMPT:
            return self.conditions
        return {"answer": self.answer, "picks": self.picks}


@pytest.fixture
def use_ai():
    def put(fake):
        main.app.dependency_overrides[get_ai] = lambda: fake
        return fake

    return put


# ---------- 규칙으로 조건 읽기 (순수 함수) ----------
def test_rule_conditions_reads_level_time_area():
    cond = rule_conditions(ASK, ["새별오름"])
    assert cond == {"band": "", "difficulty": "쉬움", "area": "제주시", "max_minutes": 60, "keyword": ""}


def test_rule_conditions_reads_km_and_oreum_name():
    cond = rule_conditions("새별오름에서 5km 힘든 코스", ["새별오름", "새별"])
    assert cond["band"] == "5-10" and cond["difficulty"] == "어려움" and cond["keyword"] == "새별오름"


def test_rule_conditions_hard_and_long():
    cond = rule_conditions("10km 넘게 힘들게 뛰고 싶어", [])
    assert cond["band"] == "10-" and cond["difficulty"] == "어려움"


def test_rule_conditions_short_means_under_3km():
    assert rule_conditions("짧게 뛸 곳", [])["band"] == "0-3"


@pytest.mark.parametrize("text, minutes", [("한 시간 반", 90), ("1시간 20분", 80), ("40분만", 40), ("아무 때나", None)])
def test_read_minutes(text, minutes):
    assert read_minutes(text) == minutes


@pytest.mark.parametrize("text, rainy", [("오늘 비 오는데", True), ("비가 와요", True), ("준비 운동 코스", False), ("대비", False)])
def test_is_rainy(text, rainy):
    assert is_rainy(text) is rainy


def test_minutes_text():
    assert [minutes_text(m) for m in (40, 60, 74)] == ["40분", "1시간", "1시간 14분"]


def test_clean_conditions_drops_unknown_values():
    cond = clean_conditions({"band": "1-2", "difficulty": "지옥", "area": "부산", "max_minutes": "abc", "keyword": None})
    assert cond == {"band": "", "difficulty": "", "area": "", "max_minutes": None, "keyword": ""}


# ---------- 키가 없을 때: 규칙 답 ----------
def test_chat_without_key_answers_by_rule(client):
    body = client.post("/chat", headers=DEV, json={"message": "쉬운 코스 추천해 줘"}).json()
    assert body["mode"] == "rule"
    assert body["conditions"]["difficulty"] == "쉬움"
    assert [c["difficulty"] for c in body["courses"]] == ["쉬움", "쉬움"]
    assert all(c["reason"] and c["minutes"] > 0 for c in body["courses"])
    assert "확인" in body["answer"]  # 확인 안 됨 코스 → 현장 안내판 확인 안내


def test_chat_skips_closed_courses(client, repo):
    # 도너리오름은 자연휴식년제로 출입 금지(2026-12-31 까지)
    repo.courses.append(make_course(9, "도너리오름 둘레 코스", 1, 2000, 10, "쉬움", (33.48, 126.82), via=["도너리오름"]))
    body = client.post("/chat", headers=DEV, json={"message": "도너리오름 쉬운 코스"}).json()
    assert 9 not in [c["id"] for c in body["courses"]]


def test_chat_relaxes_conditions_when_nothing_matches(client):
    body = client.post("/chat", headers=DEV, json={"message": "어려운 2km 코스"}).json()
    assert body["courses"]  # 어려움 + 0-3km 코스는 없어서 거리 조건을 풀고 찾음
    assert "거리" in body["answer"]


def test_chat_with_no_open_course_says_so(client, repo):
    repo.courses = [make_course(9, "도너리오름 둘레 코스", 1, 2000, 10, "쉬움", (33.48, 126.82), via=["도너리오름"])]
    body = client.post("/chat", headers=DEV, json={"message": "아무 코스나"}).json()
    assert body["courses"] == [] and "찾지 못했어요" in body["answer"]


def test_chat_uses_my_position_for_near(client):
    body = client.post("/chat", headers=DEV, json={"message": "가까운 코스", "lat": 33.46, "lng": 126.94}).json()
    assert body["courses"][0]["id"] == 3  # 성산일출봉 출발점이 가장 가까움
    assert body["courses"][0]["away_m"] is not None


@pytest.mark.parametrize(
    "payload",
    [{"message": ""}, {"message": "가" * 301}, {"message": "hi", "history": [{"role": "admin", "text": "x"}]}],
)
def test_chat_rejects_bad_request(client, payload):
    assert client.post("/chat", headers=DEV, json=payload).status_code == 422


# ---------- AI 가 있을 때 ----------
def test_chat_with_ai_keeps_only_candidates(client, use_ai):
    fake = use_ai(FakeAi(conditions={"difficulty": "쉬움"}, picks=[{"id": 2, "reason": "평지라 편해요"}, {"id": 999, "reason": "지어낸 코스"}]))
    body = client.post("/chat", headers=DEV, json={"message": ASK}).json()
    assert body["mode"] == "ai"
    assert body["answer"] == "이 코스들을 추천해요."
    assert [(c["id"], c["reason"]) for c in body["courses"]] == [(2, "평지라 편해요")]
    assert len(fake.prompts) == 2  # 조건 읽기 + 고르기


def test_chat_ai_sees_only_db_candidates(client, use_ai, repo):
    repo.courses.append(make_course(9, "도너리오름 둘레 코스", 1, 2000, 10, "쉬움", (33.48, 126.82), via=["도너리오름"]))
    fake = use_ai(FakeAi(picks=[{"id": 9}]))
    body = client.post("/chat", headers=DEV, json={"message": "아무 코스나"}).json()
    assert '"id": 9' not in fake.prompts[1]  # 출입 금지 코스는 후보로도 보여 주지 않음
    assert body["mode"] == "rule" and 9 not in [c["id"] for c in body["courses"]]


def test_chat_falls_back_to_rule_when_ai_fails(client, use_ai):
    use_ai(FakeAi(fail=True))
    body = client.post("/chat", headers=DEV, json={"message": ASK}).json()
    assert body["mode"] == "rule" and body["courses"]


def test_chat_sends_only_recent_history(client, use_ai):
    fake = use_ai(FakeAi(picks=[{"id": 1}]))
    history = [{"role": "user" if i % 2 == 0 else "bot", "text": f"말{i}"} for i in range(10)]
    client.post("/chat", headers=DEV, json={"message": "그럼 짧은 건?", "history": history})
    assert "말3" not in fake.prompts[0] and "말4" in fake.prompts[0] and "말9" in fake.prompts[0]


# ---------- /status ----------
def test_status_without_key(client):
    assert client.get("/status").json() == {"database": "ok", "courses": 4, "ai": "rule"}


def test_status_with_key_and_broken_db(client, repo, monkeypatch):
    monkeypatch.setattr(settings, "gemini_api_key", "test-key")

    def broken():
        raise RuntimeError("DB 꺼짐")

    repo.list_courses = broken
    assert client.get("/status").json() == {"database": "error", "courses": None, "ai": "ai"}


# ---------- Gemini 부르기: 주 모델이 붐비면 가벼운 모델로 ----------
def test_ask_json_falls_back_to_light_model(monkeypatch):
    from services import gemini

    tried = []

    def fake(model, system, prompt, key):
        tried.append(model)
        if model == "main":
            raise RuntimeError("503 UNAVAILABLE")
        return {"ok": True}

    monkeypatch.setattr(gemini, "_ask_model", fake)
    monkeypatch.setattr(settings, "gemini_model", "main")
    monkeypatch.setattr(settings, "gemini_fallback_model", "lite")
    assert gemini.ask_json("s", "p") == {"ok": True}
    assert tried == ["main", "lite"]


def test_extract_json_strips_fences():
    from services.gemini import extract_json

    assert extract_json('```json\n{"a": 1}\n```') == {"a": 1}
    with pytest.raises(ValueError):
        extract_json("JSON 없음")


# ---------- 사용량 제한: 기기 번호 · 무료 3번 · 본인 키 · 분당 5번 ----------
from datetime import datetime, timedelta, timezone  # noqa: E402

from deps import get_ai_with_key  # noqa: E402
from services import chat_limits  # noqa: E402
from services.chat_limits import ChatLimitError, count_minute  # noqa: E402

AI_PICK_1 = {"picks": [{"id": 1, "reason": "이유"}]}


@pytest.fixture
def server_ai(use_ai):
    """서버 키가 있는 것처럼: 늘 AI 답(mode ai)을 주는 가짜"""
    return use_ai(FakeAi(**AI_PICK_1))


@pytest.fixture
def own_key_ai():
    """본인 키로 묻는 가짜. 어떤 키로 불렸는지 기록하고, 'bad' 가 든 키는 실패시킴"""
    keys: list[str] = []

    def make(key):
        keys.append(key)
        return FakeAi(fail="bad" in key, **AI_PICK_1)

    main.app.dependency_overrides[get_ai_with_key] = lambda: make
    return keys


def test_chat_needs_device_id(client):
    assert client.post("/chat", json={"message": "쉬운 코스"}).status_code == 400
    assert client.post("/chat", headers={"X-Device-Id": "short"}, json={"message": "쉬운 코스"}).status_code == 400
    assert client.get("/chat/usage").status_code == 400


def test_free_three_then_402(client, repo, server_ai, monkeypatch):
    monkeypatch.setattr(chat_limits, "PER_MINUTE", 100)  # 이 테스트는 무료 횟수만 봄
    lefts = [client.post("/chat", headers=DEV, json={"message": "쉬운 코스"}).json()["usage"]["free_left"] for _ in range(3)]
    assert lefts == [2, 1, 0]
    res = client.post("/chat", headers=DEV, json={"message": "쉬운 코스"})
    assert res.status_code == 402 and "본인 Gemini 키" in res.json()["detail"]
    assert client.get("/chat/usage", headers=DEV).json() == {"free_total": 3, "free_left": 0, "ai": "ai"}
    # 다른 기기는 따로 셈
    other = client.post("/chat", headers={"X-Device-Id": "other-device-02"}, json={"message": "쉬운 코스"})
    assert other.json()["usage"]["free_left"] == 2


def test_rule_answer_does_not_use_free(client, use_ai):
    use_ai(FakeAi(fail=True))  # 서버 키는 있지만 AI 가 실패 → 규칙 답
    body = client.post("/chat", headers=DEV, json={"message": "쉬운 코스"}).json()
    assert body["mode"] == "rule" and body["usage"]["free_left"] == 3


def test_no_server_key_never_402(client, repo):
    repo.chat_usage[DEV["X-Device-Id"]] = {"device_id": DEV["X-Device-Id"], "used": 3, "minute_start": "2026-01-01T00:00:00+00:00", "minute_count": 0}
    res = client.post("/chat", headers=DEV, json={"message": "쉬운 코스"})
    assert res.status_code == 200 and res.json()["mode"] == "rule"
    assert client.get("/chat/usage", headers=DEV).json()["ai"] == "rule"


def test_own_key_after_free_is_used_up(client, repo, server_ai, own_key_ai):
    repo.chat_usage[DEV["X-Device-Id"]] = {"device_id": DEV["X-Device-Id"], "used": 3, "minute_start": "2026-01-01T00:00:00+00:00", "minute_count": 0}
    res = client.post("/chat", headers=DEV | {"X-Gemini-Key": "AIzaMyOwnKey12345"}, json={"message": "쉬운 코스"})
    body = res.json()
    assert res.status_code == 200 and body["mode"] == "ai"
    assert body["usage"] == {"free_total": 3, "free_left": 0, "own_key": True} and body["notice"] == ""
    assert own_key_ai == ["AIzaMyOwnKey12345"]
    assert "AIzaMyOwnKey12345" not in str(repo.chat_usage)  # 키는 저장하지 않음


def test_own_key_failure_gives_notice(client, own_key_ai):
    body = client.post("/chat", headers=DEV | {"X-Gemini-Key": "AIza-bad-key-000"}, json={"message": "쉬운 코스"}).json()
    assert body["mode"] == "rule" and "입력한 키" in body["notice"]


def test_own_key_with_bad_shape_is_400(client, own_key_ai):
    res = client.post("/chat", headers=DEV | {"X-Gemini-Key": "not a key!"}, json={"message": "쉬운 코스"})
    assert res.status_code == 400 and own_key_ai == []


def test_six_per_minute_is_429_even_with_own_key(client, own_key_ai):
    headers = DEV | {"X-Gemini-Key": "AIzaMyOwnKey12345"}
    codes = [client.post("/chat", headers=headers, json={"message": "쉬운 코스"}).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]


def test_count_minute_resets_after_a_minute():
    now = datetime(2026, 12, 3, 12, 0, tzinfo=timezone.utc)
    row = {"device_id": "d", "used": 0, "minute_start": now.isoformat(), "minute_count": 5}
    with pytest.raises(ChatLimitError) as error:
        count_minute(row, now + timedelta(seconds=59))
    assert error.value.status == 429
    fresh = count_minute(row, now + timedelta(seconds=60))
    assert fresh["minute_count"] == 1
