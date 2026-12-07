"""DB(Supabase)에 묻고 답을 받아 오는 곳. (저장소 패턴)

서버의 다른 파일은 DB 를 직접 만지지 않고 여기 있는 함수만 부릅니다.
=> DB 가 바뀌어도 이 파일만 고치면 되고, 테스트에서는 가짜(tests/fakes.py)로 바꿔 끼울 수 있습니다.

다른 파일이 기대하는 함수는 아래가 전부입니다. 가짜 DB 도 이 이름과 모양만 맞추면 됩니다.
  list_spots(page, size) → (목록, 전체 개수)
  get_spot(spot_id) → 한 곳 또는 None
  list_oreums(q) → 오름 목록 (이름순, q 가 있으면 이름에 q 가 든 것만, 숨긴 오름 빼고)
  get_oreum(oreum_id) → 한 곳 또는 None (숨긴 오름도 None)
  list_courses() → 러닝 코스 모두 (길·높이 자료 없이)
  get_course(course_id) → 한 곳(길·높이 포함) 또는 None
  review_stats() → {코스 id: {"rating_avg", "review_count"}} (후기 있는 코스만)
  list_reviews(course_id, page, size) → (후기 목록 최근 순, 전체 개수)
  get_review(course_id, user_id) → 그 사람의 후기 또는 None
  save_review(row) → 그 사람의 후기를 넣거나 덮어쓰고 저장된 줄을 돌려줌
  delete_review(course_id, user_id) → 그 사람의 후기를 지움
  get_chat_usage(device_id) → 그 기기의 챗봇 사용량 한 줄 또는 None
  save_chat_usage(row) → 그 기기의 사용량 한 줄을 넣거나 덮어씀
  get_profile(user_id) → 그 사람의 profiles 한 줄 또는 None (이용 정지 확인)
  admin_list_users(q, start, limit) → 사용자 목록 (가입 순, 후기 수 포함)
  admin_get_user(user_id) → 사용자 한 명 또는 None
  set_suspended(user_id, suspended) → 정지 / 해제
  admin_list_oreums(q, hidden, start, limit) → 오름 목록 (번호 순, 숨긴 오름 포함)
  admin_get_oreum(oreum_id) → 오름 한 곳(숨긴 오름 포함) 또는 None
  insert_oreum(row) → 넣은 오름 / update_oreum(oreum_id, fields) → 고친 오름
  export_rows(table) / import_rows(table, rows, on_conflict) → 다른 DB 로 옮길 때만(copy_to_cloud.py)
"""

from functools import lru_cache

from supabase import Client, create_client

from config import settings


@lru_cache
def get_client() -> Client:
    """Supabase 연결은 한 번만 만들어 계속 씁니다."""
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError("api/.env 에 SUPABASE_URL 과 SUPABASE_SERVICE_ROLE_KEY 를 넣어 주세요.")
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


class SupabaseRepo:
    def __init__(self, client: Client):
        self.db = client

    # ---------- 관광지 ----------
    def list_spots(self, page=1, size=20):
        """관광지를 id 순서로 쪽을 나눠 돌려줍니다. → (목록, 전체 개수)"""
        query = self.db.table("spots").select("*", count="exact")
        start = (page - 1) * size
        result = query.order("id").range(start, start + size - 1).execute()
        return result.data, result.count or 0

    def get_spot(self, spot_id: int):
        result = self.db.table("spots").select("*").eq("id", spot_id).limit(1).execute()
        return result.data[0] if result.data else None

    # ---------- 오름 ----------
    # DB 칸 이름(source_id)을 화면에 주는 이름(osm_id)으로 바꿔 꺼냅니다.
    OREUM_COLUMNS = "id,osm_id:source_id,name,name_en,lat,lng,ele,kind,image_url,image_credit,image_source_url"

    def list_oreums(self, q: str = ""):
        """오름을 이름순으로 모두 돌려줍니다(400곳 안팎이라 한 번에). q 가 있으면 이름에 q 가 든 것만."""
        query = self.db.table("oreums").select(self.OREUM_COLUMNS).eq("hidden", False)
        if q:
            # PostgREST 의 "아무 글자" 표시는 * 입니다(% 는 주소에서 깨질 수 있음).
            query = query.ilike("name", f"*{q}*")
        rows = query.execute().data
        # DB(도커 Postgres)의 기본 정렬 규칙은 한글 가나다순이 아니라서, 여기서 이름순으로 다시 정렬합니다.
        return sorted(rows, key=lambda r: r["name"])

    def get_oreum(self, oreum_id: int):
        result = (
            self.db.table("oreums").select(self.OREUM_COLUMNS)
            .eq("id", oreum_id).eq("hidden", False).limit(1).execute()
        )
        return result.data[0] if result.data else None


    # ---------- 러닝 코스 ----------
    # 목록에는 무거운 길(path)·높이(profile) 자료를 빼고 가져옵니다.
    # oreum:oreums(...) 는 중심 오름(oreum_id)의 사진 칸을 함께 붙여 가져오는 PostgREST 문법입니다.
    COURSE_COLUMNS = (
        "id,key,kind,name,oreum_id,via,distance_m,ascent_m,max_grade,difficulty,start_lat,start_lng,shape,"
        "oreum:oreums(image_url,image_credit,image_source_url)"
    )

    def list_courses(self):
        """러닝 코스를 모두 돌려줍니다(수백 개라 한 번에). 거르기·정렬은 services/courses.py 가 합니다."""
        return self.db.table("courses").select(self.COURSE_COLUMNS).order("id").execute().data

    def get_course(self, course_id: int):
        columns = self.COURSE_COLUMNS + ",path,profile"
        result = self.db.table("courses").select(columns).eq("id", course_id).limit(1).execute()
        return result.data[0] if result.data else None


    # ---------- 코스 별점 후기 ----------
    # 쓰고 고치고 지우는 질의에는 항상 user_id 조건을 붙여, 남의 후기를 건드리지 않습니다.
    # (서버는 비밀 키로 접속해 RLS 를 건너뛰기 때문)
    REVIEW_COLUMNS = "id,course_id,user_id,nickname,rating,body,created_at,updated_at"

    def review_stats(self):
        rows = self.db.table("course_review_stats").select("*").execute().data
        return {r["course_id"]: {"rating_avg": r["rating_avg"], "review_count": r["review_count"]} for r in rows}

    def list_reviews(self, course_id: int, page: int = 1, size: int = 20):
        start = (page - 1) * size
        result = (
            self.db.table("course_reviews").select(self.REVIEW_COLUMNS, count="exact")
            .eq("course_id", course_id).order("updated_at", desc=True).order("id", desc=True)
            .range(start, start + size - 1).execute()
        )
        return result.data, result.count or 0

    def get_review(self, course_id: int, user_id: str):
        result = (
            self.db.table("course_reviews").select(self.REVIEW_COLUMNS)
            .eq("course_id", course_id).eq("user_id", user_id).limit(1).execute()
        )
        return result.data[0] if result.data else None

    def save_review(self, row: dict):
        result = self.db.table("course_reviews").upsert(row, on_conflict="course_id,user_id").execute()
        return result.data[0]

    def delete_review(self, course_id: int, user_id: str):
        self.db.table("course_reviews").delete().eq("course_id", course_id).eq("user_id", user_id).execute()


    # ---------- 코치 챗봇 사용량 (기기마다) ----------
    # 질의에는 항상 device_id 조건을 붙여, 다른 기기의 줄을 읽거나 고치지 않습니다.
    def get_chat_usage(self, device_id: str):
        result = self.db.table("chat_usage").select("*").eq("device_id", device_id).limit(1).execute()
        return result.data[0] if result.data else None

    def save_chat_usage(self, row: dict):
        self.db.table("chat_usage").upsert(row, on_conflict="device_id").execute()


    # ---------- 관리자 (사용자 · 오름) ----------
    # 관리자 확인은 auth.get_admin_user 가 먼저 합니다. 여기는 DB 에 묻기만 합니다.
    # 나눠 받기: start 번째부터 limit 개. (서비스가 하나 더 받아 보고 "다음이 있는지" 정합니다)
    ADMIN_USER_COLUMNS = "id,email,suspended,created_at,review_count"
    ADMIN_OREUM_COLUMNS = OREUM_COLUMNS + ",source,hidden"

    def get_profile(self, user_id: str):
        result = self.db.table("profiles").select("id,suspended").eq("id", user_id).limit(1).execute()
        return result.data[0] if result.data else None

    def admin_list_users(self, q: str = "", start: int = 0, limit: int = 21):
        query = self.db.table("admin_users").select(self.ADMIN_USER_COLUMNS)
        if q:
            query = query.ilike("email", f"*{q}*")
        return query.order("no").range(start, start + limit - 1).execute().data

    def admin_get_user(self, user_id: str):
        result = self.db.table("admin_users").select(self.ADMIN_USER_COLUMNS).eq("id", user_id).limit(1).execute()
        return result.data[0] if result.data else None

    def set_suspended(self, user_id: str, suspended: bool):
        self.db.table("profiles").update({"suspended": suspended}).eq("id", user_id).execute()

    def admin_list_oreums(self, q: str = "", hidden: bool | None = None, start: int = 0, limit: int = 21):
        query = self.db.table("oreums").select(self.ADMIN_OREUM_COLUMNS)
        if q:
            query = query.ilike("name", f"*{q}*")
        if hidden is not None:
            query = query.eq("hidden", hidden)
        return query.order("id").range(start, start + limit - 1).execute().data

    def admin_get_oreum(self, oreum_id: int):
        result = self.db.table("oreums").select(self.ADMIN_OREUM_COLUMNS).eq("id", oreum_id).limit(1).execute()
        return result.data[0] if result.data else None

    def insert_oreum(self, row: dict):
        result = self.db.table("oreums").insert(row).execute()
        return self.admin_get_oreum(result.data[0]["id"])

    def update_oreum(self, oreum_id: int, fields: dict):
        self.db.table("oreums").update(fields).eq("id", oreum_id).execute()
        return self.admin_get_oreum(oreum_id)


    # ---------- 다른 DB 로 옮기기 (copy_to_cloud.py 전용) ----------
    def export_rows(self, table: str, columns: str = "*"):
        """표의 모든 줄을 200줄씩 나눠 받습니다(Supabase 는 한 번에 1000줄까지만 줌)."""
        rows, start = [], 0
        while True:
            chunk = self.db.table(table).select(columns).order("id").range(start, start + 199).execute().data
            rows.extend(chunk)
            if len(chunk) < 200:
                return rows
            start += 200

    def import_rows(self, table: str, rows: list[dict], on_conflict: str):
        """같은 원본(on_conflict 열)이 있으면 덮어쓰고 없으면 넣습니다. 50줄씩."""
        for i in range(0, len(rows), 50):
            self.db.table(table).upsert(rows[i : i + 50], on_conflict=on_conflict).execute()


def get_repo() -> SupabaseRepo:
    return SupabaseRepo(get_client())
