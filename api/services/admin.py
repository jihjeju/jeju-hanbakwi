"""관리자 화면의 일: 사용자 정지·해제, 오름 추가·수정·숨김. 주소 파일(routers/admin.py)은 이 함수들만 부릅니다.

- 지우지 않습니다. 사용자는 정지하고 오름은 숨깁니다(둘 다 되돌릴 수 있음).
- 규칙에 어긋나면 AdminError 를 던지고, 주소가 그 글을 그대로 detail 로 돌려줍니다(화면이 그대로 보여 줌).
"""

import time

from services.paging import page_of

# 제주 섬(우도·가파도 포함)을 넉넉히 감싸는 네모. 이 밖이면 잘못 적은 좌표로 봅니다.
JEJU_LAT = (33.1, 33.6)
JEJU_LNG = (126.1, 127.0)
KINDS = ("peak", "volcano", "hill")
OUTSIDE_JEJU = "제주 안의 위치가 아니에요. 위도 33.1~33.6, 경도 126.1~127.0 사이로 적어 주세요."


class AdminError(ValueError):
    """요청 값이 규칙에 맞지 않음 → 주소에서 detail 과 함께 status 로 바꿉니다."""

    def __init__(self, message: str, status: int = 422):
        super().__init__(message)
        self.status = status


# ---------- 사용자 ----------
def list_users(repo, q: str = "", cursor: str | None = None, size: int = 20) -> dict:
    return page_of(lambda start, limit: repo.admin_list_users(q=q, start=start, limit=limit), cursor, size)


def set_suspended(repo, admin_id: str, user_id: str, suspended: bool) -> dict:
    # 관리자가 실수로 자기 자신을 정지하면 아무도 정지를 풀 수 없게 되므로 막습니다.
    if user_id == admin_id and suspended:
        raise AdminError("자기 자신은 정지할 수 없어요.", status=400)
    if repo.admin_get_user(user_id) is None:
        raise AdminError("사용자를 찾을 수 없어요.", status=404)
    repo.set_suspended(user_id, suspended)
    return repo.admin_get_user(user_id)


def is_suspended(repo, user_id: str) -> bool:
    """profiles 에 줄이 없으면(가입 기록 전) 정지되지 않은 것으로 봅니다."""
    profile = repo.get_profile(user_id)
    return bool(profile and profile.get("suspended"))


# ---------- 오름 ----------
def list_oreums(repo, q: str = "", hidden: bool | None = None, cursor: str | None = None, size: int = 20) -> dict:
    return page_of(lambda start, limit: repo.admin_list_oreums(q=q, hidden=hidden, start=start, limit=limit), cursor, size)


def _clean_text(value, name: str, limit: int) -> str | None:
    """선택 글 칸: 앞뒤 빈칸을 지우고, 비었으면 None(=지움)."""
    if value is None:
        return None
    text = str(value).strip()
    if len(text) > limit:
        raise AdminError(f"{name}은(는) {limit}자까지 적을 수 있어요.")
    return text or None


def _clean_url(value, name: str) -> str | None:
    text = _clean_text(value, name, 500)
    if text and not text.startswith("https://"):
        raise AdminError(f"{name}는 https:// 로 시작해야 해요.")
    return text


def clean_oreum(fields: dict, creating: bool) -> dict:
    """화면이 보낸 칸을 검사하고 DB 칸 모양으로 바꿉니다. 보낸 칸만 돌려줍니다(수정은 보낸 칸만 고침)."""
    out: dict = {}
    if creating:
        for need, message in (("name", "이름을 적어 주세요."), ("lat", "위도를 적어 주세요."), ("lng", "경도를 적어 주세요.")):
            if fields.get(need) in (None, ""):
                raise AdminError(message)

    if "name" in fields:
        name = (fields["name"] or "").strip()
        if not name:
            raise AdminError("이름을 적어 주세요.")
        if len(name) > 40:
            raise AdminError("이름은 40자까지 적을 수 있어요.")
        out["name"] = name
    for key in ("lat", "lng"):
        if key in fields:
            if fields[key] is None:
                raise AdminError("위도·경도는 지울 수 없어요.")
            out[key] = float(fields[key])
    if "lat" in out and not JEJU_LAT[0] <= out["lat"] <= JEJU_LAT[1]:
        raise AdminError(OUTSIDE_JEJU)
    if "lng" in out and not JEJU_LNG[0] <= out["lng"] <= JEJU_LNG[1]:
        raise AdminError(OUTSIDE_JEJU)
    if "name_en" in fields:
        out["name_en"] = _clean_text(fields["name_en"], "영문 이름", 60)
    if "ele" in fields:
        ele = fields["ele"]
        if ele is not None and not 0 <= ele <= 2000:
            raise AdminError("높이는 0~2000m 사이로 적어 주세요.")
        out["ele"] = None if ele is None else int(ele)
    if "kind" in fields:
        kind = fields["kind"] or "peak"
        if kind not in KINDS:
            raise AdminError("종류는 peak · volcano · hill 중에서 골라 주세요.")
        out["kind"] = kind
    if "image_url" in fields:
        out["image_url"] = _clean_url(fields["image_url"], "사진 주소")
    if "image_source_url" in fields:
        out["image_source_url"] = _clean_url(fields["image_source_url"], "사진 원본 주소")
    if "image_credit" in fields:
        out["image_credit"] = _clean_text(fields["image_credit"], "사진 출처", 200)
    if "hidden" in fields:
        out["hidden"] = bool(fields["hidden"])
    return out


def create_oreum(repo, fields: dict) -> dict:
    row = clean_oreum(fields, creating=True)
    row.setdefault("kind", "peak")
    # 관리자가 넣은 오름은 OpenStreetMap 원본 번호가 없으므로 "admin/시각" 번호를 붙입니다(unique 칸).
    row |= {"source": "admin", "source_id": f"admin/{time.time_ns()}"}
    return repo.insert_oreum(row)


def update_oreum(repo, oreum_id: int, fields: dict) -> dict:
    if not fields:
        raise AdminError("고칠 칸을 하나 이상 보내 주세요.", status=400)
    if repo.admin_get_oreum(oreum_id) is None:
        raise AdminError("오름을 찾을 수 없어요.", status=404)
    return repo.update_oreum(oreum_id, clean_oreum(fields, creating=False))
