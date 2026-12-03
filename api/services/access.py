"""코스 출입 상태 정하기 (일). 근거가 있는 것만 상태를 바꿉니다.

지도 자료로 자동으로 만든 코스는 실제로 달릴 수 있는지 아무도 확인하지 않았습니다.
그래서 처음에는 모두 "확인 안 됨"이고, 아래 근거가 있을 때만 상태가 바뀝니다.
  - NOTICES: 자연휴식년제·땅 주인 통제 같은 공고 (오름 이름으로 맞춤)
  - VERIFIED: 사람이 근거를 보고 "달릴 수 있다"고 확인한 코스 (코스 key 로 맞춤)
  - osm_access: OpenStreetMap 에 "출입 금지·사유"로 표시된 길을 지난 거리
    (check_osm_access.py 가 만든 api/data/course_osm_access.json, 테스트에서는 코스에 직접 넣음)

공고가 바뀌면 표에 한 줄 고치고 checked(확인한 날)도 바꿉니다. 규칙을 복잡하게 만들지 않습니다.
"""

import json
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from pathlib import Path

# 앞의 것이 이깁니다 (가장 조심해야 할 상태가 먼저).
STATUSES = ("출입 금지", "사유지 주의", "일부 통제", "확인됨", "확인 안 됨")

OSM_PRIVATE_MIN_M = 100  # 이보다 짧게 스치는 것은 길을 건너거나 입구 앞을 지나는 정도라 뺍니다
OSM_NOTE = "OpenStreetMap 에 '출입 금지·사유'로 표시된 길을 약 {m}m 지나요"
OSM_SOURCE = "OpenStreetMap"
OSM_CHECKED = "2026-12-03"  # check_osm_access.py 로 OSM 자료를 받은 날


@dataclass(frozen=True)
class Notice:
    oreum: str           # 오름 이름 (course.via 에 든 이름)
    status: str          # STATUSES 중 하나
    text: str            # 화면에 보여 줄 설명
    until: date | None   # 끝나는 날 (None = 별도 고시까지)
    source: str          # 출처 주소
    checked: str         # 확인한 날 YYYY-MM-DD


KHAN_2024 = "https://www.khan.co.kr/article/202412301352001"  # 경향신문 2024-12-30 "내년에도 탐방 제한 휴식년제 제주의 오름은 어디?"

NOTICES: list[Notice] = [
    Notice("도너리오름", "출입 금지", "도너리오름 자연휴식년제 — 2026-12-31 까지 출입 금지", date(2026, 12, 31), KHAN_2024, "2026-12-03"),
    Notice("물찻오름", "출입 금지", "물찻오름 자연휴식년제 — 탐방로 정비가 끝나 별도 고시할 때까지 출입 금지", None, KHAN_2024, "2026-12-03"),
    Notice("송악산", "일부 통제", "송악산 정상부·일부 탐방로 자연휴식년제 — 2027-07-31 까지", date(2027, 7, 31), KHAN_2024, "2026-12-03"),
    Notice("백약이오름", "일부 통제", "백약이오름 정상부 출입 제한(자연휴식년제) — 별도 고시까지", None, KHAN_2024, "2026-12-03"),
    Notice("문석이오름", "사유지 주의", "문석이오름 — 휴식년제는 2025-01-01 풀렸지만 땅 주인이 초지 관리로 출입을 막고 있어요", None, KHAN_2024, "2026-12-03"),
]

# 사람이 확인한 코스: 코스 key → (근거, 출처, 확인한 날). 확인하지 않은 코스를 넣지 않습니다.
VERIFIED: dict[str, tuple[str, str, str]] = {}

OSM_FILE = Path(__file__).parent.parent / "data" / "course_osm_access.json"


@lru_cache
def osm_access_table() -> dict[str, list[dict]]:
    """check_osm_access.py 가 만든 {코스 key: [{"kind", "meters"}]}. 파일이 없으면 빈 표."""
    return json.loads(OSM_FILE.read_text("utf-8")) if OSM_FILE.exists() else {}


def course_access(course: dict, today: date | None = None) -> dict:
    """코스 한 줄 → {"access": 상태, "access_notes": [근거, ...]}"""
    today = today or date.today()
    found: list[tuple[str, dict]] = []
    via = set(course.get("via") or [])
    for n in NOTICES:
        if n.oreum in via and (n.until is None or today <= n.until):
            found.append((n.status, {"text": n.text, "source": n.source, "checked": n.checked}))
    osm = course["osm_access"] if "osm_access" in course else osm_access_table().get(course.get("key", ""), [])
    for item in osm:
        if item.get("kind") == "private" and item.get("meters", 0) >= OSM_PRIVATE_MIN_M:
            note = {"text": OSM_NOTE.format(m=item["meters"]), "source": OSM_SOURCE, "checked": OSM_CHECKED}
            found.append(("사유지 주의", note))
    if course.get("key") in VERIFIED:
        text, source, checked = VERIFIED[course["key"]]
        found.append(("확인됨", {"text": text, "source": source, "checked": checked}))
    if not found:
        return {"access": "확인 안 됨", "access_notes": []}
    found.sort(key=lambda f: STATUSES.index(f[0]))
    return {"access": found[0][0], "access_notes": [note for _, note in found]}
