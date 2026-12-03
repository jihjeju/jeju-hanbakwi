"""러닝 코스 코치 챗봇 (일). 주소 파일(routers/chat.py)은 reply 만 부릅니다.

흐름
  1. 질문에서 조건(거리·난이도·지역·시간·오름 이름)을 읽습니다. AI 가 있으면 AI 로, 없으면 규칙으로.
  2. DB 코스 중 조건에 맞는 후보를 찾습니다(출입 금지는 뺌). 없으면 조건을 하나씩 풀어 다시 찾습니다.
  3. 후보 목록만 AI 에게 주고 2~3개를 골라 설명하게 합니다.
  4. AI 가 후보에 없는 id 를 말하면 버립니다(지어낸 코스 금지).
  5. 키가 없거나 AI 가 실패하면 규칙으로 고른 대체 답(mode "rule")을 돌려줍니다.

ask 는 "AI 에게 묻는 함수"(services/gemini.ask_json 모양)이고, 없으면 None 입니다. 테스트는 가짜를 넣습니다.
"""

import json
import logging
import re
from typing import Callable

from constants import CITY_HALL
from services.access import STATUSES
from services.course_math import BANDS, distance_m, in_band
from services.courses import find_courses

log = logging.getLogger("chat")

Ask = Callable[[str, str], dict]

HISTORY_TURNS = 6     # 앞선 대화는 최근 이만큼만 씀
CANDIDATES = 10       # AI 에게 보여 줄 후보 수
PICKS = 3             # 추천 코스 최대 수

DIFFICULTIES = ("쉬움", "보통", "어려움")
ALLOWED_ACCESS = [s for s in STATUSES if s != "출입 금지"]

# 지역 → (중심 위도, 경도, 반경 m). 지역을 말하면 중심에서 반경 안의 코스만 고릅니다.
AREA_CENTERS = {
    "제주시": (*CITY_HALL, 15_000),
    "서귀포시": (33.2539, 126.5601, 15_000),
    "동부": (33.44, 126.80, 18_000),
    "서부": (33.37, 126.30, 18_000),
}

# ---------- 1. 조건 읽기 ----------
# 규칙 방식의 낱말 표. 틀리는 말이 있으면 규칙을 복잡하게 만들지 말고 표에 낱말을 더합니다.
DIFFICULTY_WORDS = {
    "쉬움": ("초보", "처음", "입문", "쉬운", "쉽게", "가볍", "가벼운", "평지", "완만", "오르막 적", "오르막 없", "회복"),
    "어려움": ("고급", "힘든", "힘들", "빡센", "빡세", "어려운", "도전", "오르막 많", "업힐", "트레일"),
    "보통": ("중급", "적당", "보통"),
}
AREA_WORDS = {
    "서귀포시": ("서귀포", "중문", "남원", "안덕"),
    "동부": ("동부", "동쪽", "성산", "구좌", "표선", "조천", "우도"),
    "서부": ("서부", "서쪽", "한림", "애월", "한경", "대정", "협재"),
    "제주시": ("제주시", "시내", "시청", "공항", "노형", "연동"),
}
# "비" 앞에 글자가 붙은 말(준비·대비)은 비가 아닙니다.
RAIN_PATTERN = re.compile(r"(?<![가-힣])비\s*(?:가|오|와|내|소식|올)|우천|장마|젖은")
SHORT_WORDS = ("짧", "가볍게", "잠깐", "출근 전", "점심")
LONG_WORDS = ("길게", "장거리", "오래")
KOREAN_HOURS = {"한": 1, "두": 2, "세": 3}


def empty_conditions() -> dict:
    return {"band": "", "difficulty": "", "area": "", "max_minutes": None, "keyword": ""}


def band_of_km(km: float) -> str:
    for name, (low, high) in BANDS.items():
        if low <= km * 1000 < high:
            return name
    return ""


def read_minutes(text: str) -> int | None:
    """'1시간', '한 시간 반', '40분', '1시간 20분' → 분"""
    hours = re.search(r"(\d+(?:\.\d+)?|한|두|세)\s*시간\s*(반)?(?:\s*(\d+)\s*분)?", text)
    if hours:
        h = KOREAN_HOURS.get(hours.group(1)) or float(hours.group(1))
        return round(h * 60 + (30 if hours.group(2) else 0) + int(hours.group(3) or 0))
    minutes = re.search(r"(\d+)\s*분", text)
    return int(minutes.group(1)) if minutes else None


def rule_conditions(message: str, keywords: list[str]) -> dict:
    """규칙으로 조건 읽기. keywords 는 DB 에 있는 오름 이름들(긴 것부터 맞춤)."""
    text = f" {message} "
    cond = empty_conditions()
    for level, words in DIFFICULTY_WORDS.items():
        if any(w in text for w in words):
            cond["difficulty"] = level
            break
    for area, words in AREA_WORDS.items():
        if any(w in text for w in words):
            cond["area"] = area
            break
    km = re.search(r"(\d+(?:\.\d+)?)\s*(?:km|키로|킬로)", text, re.IGNORECASE)
    if km:
        cond["band"] = band_of_km(float(km.group(1)))
    elif any(w in text for w in SHORT_WORDS):
        cond["band"] = "0-3"
    elif any(w in text for w in LONG_WORDS):
        cond["band"] = "10-"
    cond["max_minutes"] = read_minutes(text)
    cond["keyword"] = next((k for k in sorted(keywords, key=len, reverse=True) if k in text), "")
    return cond


def clean_conditions(raw: dict) -> dict:
    """AI 가 준 조건을 검사합니다. 약속한 값이 아니면 비웁니다."""
    cond = empty_conditions()
    if raw.get("band") in BANDS:
        cond["band"] = raw["band"]
    if raw.get("difficulty") in DIFFICULTIES:
        cond["difficulty"] = raw["difficulty"]
    if raw.get("area") in AREA_CENTERS:
        cond["area"] = raw["area"]
    try:
        minutes = int(raw.get("max_minutes"))
        cond["max_minutes"] = minutes if 5 <= minutes <= 600 else None
    except (TypeError, ValueError):
        pass
    cond["keyword"] = str(raw.get("keyword") or "").strip()[:20]
    return cond


CONDITION_PROMPT = f"""너는 제주 오름 러닝 코스 검색 조건을 뽑는 도우미다.
사용자의 마지막 질문(필요하면 앞선 대화도)을 읽고 아래 JSON 하나만 출력한다. 말하지 않은 조건은 빈 값으로 둔다.
{{"band": "", "difficulty": "", "area": "", "max_minutes": null, "keyword": "", "rainy": false}}
- band: 거리. "0-3"(3km 미만) · "3-5" · "5-10" · "10-"(10km 이상) 중 하나. "짧게"는 "0-3".
- difficulty: {" · ".join(DIFFICULTIES)} 중 하나. 초보·오르막 적은 → 쉬움, 힘든·오르막 많은 → 어려움.
- area: {" · ".join(AREA_CENTERS)} 중 하나. 성산·구좌·표선은 동부, 애월·한림·한경·대정은 서부.
- max_minutes: "1시간 안쪽"이면 60 같은 숫자(분).
- keyword: 사용자가 말한 오름 이름(예: 새별오름). 없으면 "".
- rainy: 비·눈이 온다고 말했으면 true."""


def history_text(history: list[dict]) -> str:
    lines = [f"{'사용자' if t['role'] == 'user' else '코치'}: {t['text']}" for t in history[-HISTORY_TURNS:]]
    return "앞선 대화:\n" + "\n".join(lines) + "\n\n" if lines else ""


def is_rainy(message: str) -> bool:
    return bool(RAIN_PATTERN.search(message))


# ---------- 2. 후보 찾기 ----------
def matches(course: dict, cond: dict) -> bool:
    if cond["band"] and not in_band(course["distance_m"], cond["band"]):
        return False
    if cond["difficulty"] and course["difficulty"] != cond["difficulty"]:
        return False
    if cond["max_minutes"] and course["minutes"] > cond["max_minutes"]:
        return False
    if cond["keyword"] and cond["keyword"] not in course["name"] and not any(cond["keyword"] in v for v in course["via"]):
        return False
    if cond["area"]:
        lat, lng, radius = AREA_CENTERS[cond["area"]]
        if distance_m(lat, lng, course["start_lat"], course["start_lng"]) > radius:
            return False
    return True


# 맞는 코스가 없을 때 푸는 순서(덜 중요한 조건부터). 오름 이름·지역은 사용자가 콕 집은 것이라 마지막에 풉니다.
RELAX_ORDER = ("band", "max_minutes", "difficulty", "area", "keyword")
RELAX_NAMES = {"band": "거리", "max_minutes": "시간", "difficulty": "난이도", "area": "지역", "keyword": "오름 이름"}


def find_candidates(repo, cond: dict, lat: float | None, lng: float | None, rainy: bool = False) -> tuple[list[dict], list[str]]:
    """조건에 맞는 후보 코스(좋은 순)와, 후보를 찾으려고 푼 조건 이름들."""
    has_position = lat is not None and lng is not None
    # 출입 금지를 뺀 모든 코스를 한 번만 읽습니다. 위치를 주면 가까운 순, 아니면 오르막 적은 순.
    rows = find_courses(repo, lat=lat, lng=lng, sort="near", size=10_000, access=ALLOWED_ACCESS)["items"]
    if not has_position and cond["area"]:
        a_lat, a_lng, _ = AREA_CENTERS[cond["area"]]
        rows.sort(key=lambda c: distance_m(a_lat, a_lng, c["start_lat"], c["start_lng"]))
    if rainy:  # 비 오는 날은 미끄러운 오르막이 적은 코스를 앞으로 (같은 순서 안에서 안정 정렬)
        rows.sort(key=lambda c: c["difficulty"] != "쉬움")

    relaxed: list[str] = []
    current = dict(cond)
    for key in (None, *RELAX_ORDER):
        if key is not None:
            if not current[key]:
                continue
            current[key] = empty_conditions()[key]
            relaxed.append(RELAX_NAMES[key])
        found = [c for c in rows if matches(c, current)]
        if found:
            return found[:CANDIDATES], relaxed
    return [], relaxed


# ---------- 3·4. AI 가 고르기 ----------
PICK_PROMPT = """너는 제주 오름 러닝 코스 코치다. 친근한 한국어 존댓말로 답한다.
규칙:
- 반드시 [후보 코스] 안의 코스만 추천한다. 목록에 없는 코스·장소를 지어내지 않는다.
- 사용자 조건에 가장 맞는 코스를 2~3개 고른다(후보가 1개면 1개).
- answer 는 4~7문장: 왜 이 코스들인지, 예상 시간(후보의 time 글을 그대로 쓴다), 출입 주의(access 가 "사유지 주의"·"일부 통제"면 꼭 알리고, "확인 안 됨"이면 현장 안내판을 확인하라고), 달리기 팁(날씨·난이도에 맞게).
- reason 은 그 코스를 고른 이유 한 문장(40자 안팎).
- 아래 JSON 하나만 출력한다.
{"answer": "답 글", "picks": [{"id": 12, "reason": "고른 이유"}]}"""


def minutes_text(minutes: int) -> str:
    """74 → '1시간 14분', 40 → '40분'"""
    hours, rest = divmod(minutes, 60)
    if not hours:
        return f"{rest}분"
    return f"{hours}시간 {rest}분" if rest else f"{hours}시간"


def brief(course: dict) -> dict:
    """AI 에게 보여 줄 코스 요약 (필요한 칸만 — 글이 짧을수록 빠르고 쌉니다)"""
    out = {
        "id": course["id"],
        "name": course["name"],
        "km": round(course["distance_m"] / 1000, 1),
        "ascent_m": course["ascent_m"],
        "difficulty": course["difficulty"],
        "minutes": course["minutes"],
        "time": minutes_text(course["minutes"]),  # AI 가 분을 시간으로 바꾸다 틀리지 않게(예: 1시간 74분) 글로 줌
        "access": course["access"],
    }
    if course["access_notes"]:
        out["access_note"] = course["access_notes"][0]["text"]
    if course.get("away_m") is not None:
        out["away_km"] = round(course["away_m"] / 1000, 1)
    return out


def ai_pick(ask: Ask, message: str, history: list[dict], candidates: list[dict], relaxed: list[str]) -> dict:
    """AI 가 후보 중에서 고르고 설명합니다. 후보에 없는 id 는 버립니다. 쓸 코스가 없으면 ValueError."""
    note = f"(조건에 맞는 코스가 없어 {'·'.join(relaxed)} 조건을 풀고 찾은 후보입니다)\n" if relaxed else ""
    prompt = (
        history_text(history)
        + f"사용자 질문: {message}\n\n[후보 코스] {note}"
        + "\n".join(json.dumps(brief(c), ensure_ascii=False) for c in candidates)
    )
    data = ask(PICK_PROMPT, prompt)
    by_id = {c["id"]: c for c in candidates}
    picks, seen = [], set()
    for raw in data.get("picks") or []:
        try:
            course_id = int(raw.get("id"))
        except (TypeError, ValueError, AttributeError):
            continue
        if course_id not in by_id or course_id in seen:  # 지어낸 코스·같은 코스 두 번은 버림
            continue
        seen.add(course_id)
        picks.append(by_id[course_id] | {"reason": str(raw.get("reason") or "")[:120]})
    if not picks:
        raise ValueError("AI 가 고른 코스가 후보에 없습니다.")
    answer = str(data.get("answer") or "").strip()[:1200] or "조건에 맞는 코스를 골라 보았어요."
    return {"answer": answer, "courses": picks[:PICKS]}


# ---------- 5. 규칙 답 (대체 답) ----------
def rule_reason(course: dict) -> str:
    text = f"{course['difficulty']} · {course['distance_m'] / 1000:.1f}km · 약 {course['minutes']}분 · 오르막 {course['ascent_m']}m"
    if course.get("away_m") is not None:
        text += f" · 여기서 {course['away_m'] / 1000:.1f}km"
    return text


BAND_NAMES = {"0-3": "3km 미만", "3-5": "3~5km", "5-10": "5~10km", "10-": "10km 이상"}


def condition_text(cond: dict) -> str:
    parts = []
    if cond["keyword"]:
        parts.append(cond["keyword"])
    if cond["area"]:
        parts.append(cond["area"])
    if cond["difficulty"]:
        parts.append(cond["difficulty"])
    if cond["band"]:
        parts.append(BAND_NAMES[cond["band"]])
    if cond["max_minutes"]:
        parts.append(f"{cond['max_minutes']}분 안")
    return " · ".join(parts)


def rule_answer(cond: dict, picks: list[dict], relaxed: list[str], rainy: bool) -> str:
    said = condition_text(cond)
    lines = [f"{said} 조건으로 코스 {len(picks)}개를 골랐어요." if said else f"오르막이 적은 코스부터 {len(picks)}개를 골랐어요."]
    if relaxed:
        lines.append(f"딱 맞는 코스가 없어 {'·'.join(relaxed)} 조건은 풀고 찾았어요.")
    for c in picks:
        if c["access"] in ("사유지 주의", "일부 통제") and c["access_notes"]:
            lines.append(f"⚠ {c['name']}: {c['access_notes'][0]['text']}")
    if any(c["access"] == "확인 안 됨" for c in picks):
        lines.append("지도 자료로 만든 코스라 출발 전에 현장 안내판·통제 표시를 꼭 확인하세요.")
    if rainy:
        lines.append("비 오는 날엔 흙길·나무 데크가 미끄러워요. 보폭을 줄이고 내리막은 걸어서 내려오세요.")
    elif cond["difficulty"] == "쉬움":
        lines.append("처음 10분은 걷듯이 천천히 시작하고, 숨이 차면 걸어도 괜찮아요.")
    else:
        lines.append("물과 휴대폰을 챙기고, 해 지기 전에 끝내세요.")
    return " ".join(lines)


# ---------- 하나로 묶기 ----------
def reply(repo, message: str, history: list[dict], lat: float | None, lng: float | None, ask: Ask | None) -> dict:
    message = message.strip()
    history = history[-HISTORY_TURNS:]
    keywords = sorted({v for c in repo.list_courses() for v in c.get("via") or []})
    rainy = is_rainy(message)

    cond = rule_conditions(message, keywords)
    mode = "rule"
    if ask:
        try:
            raw = ask(CONDITION_PROMPT, history_text(history) + f"사용자 질문: {message}")
            cond = clean_conditions(raw)
            rainy = rainy or raw.get("rainy") is True
            mode = "ai"
        except Exception as error:  # AI 가 실패해도 챗봇은 규칙 답으로 이어 갑니다
            log.warning("AI 조건 읽기 실패: %s", error)

    candidates, relaxed = find_candidates(repo, cond, lat, lng, rainy)
    if not candidates:
        return {
            "mode": mode,
            "answer": "조건에 맞는 코스를 찾지 못했어요. 거리나 지역을 바꿔서 다시 물어봐 주세요.",
            "conditions": cond,
            "courses": [],
        }

    if mode == "ai":
        try:
            picked = ai_pick(ask, message, history, candidates, relaxed)
            return {"mode": "ai", "conditions": cond, **picked}
        except Exception as error:
            log.warning("AI 코스 고르기 실패: %s", error)

    picks = [c | {"reason": rule_reason(c)} for c in candidates[:PICKS]]
    return {"mode": "rule", "answer": rule_answer(cond, picks, relaxed, rainy), "conditions": cond, "courses": picks}
