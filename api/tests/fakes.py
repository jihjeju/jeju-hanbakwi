"""테스트용 가짜 DB. repo.SupabaseRepo 와 같은 함수를 메모리 안에서 흉내 냅니다."""


def make_spot(spot_id: int, title: str, category: str, area: str, theme_tags: list[str], indoor: bool) -> dict:
    """필드는 schemas.Spot 과 같습니다."""
    return {
        "id": spot_id,
        "title": title,
        "category": category,
        "area": area,
        "address": f"제주특별자치도 {title}",
        "lat": 33.4,
        "lng": 126.5,
        "image_url": None,
        "image_credit": None,
        "image_source_url": None,
        "overview": f"{title} 소개 글입니다.",
        "one_liner": f"{title} 한 줄 소개입니다.",
        "theme_tags": theme_tags,
        "indoor": indoor,
    }


# 테스트 안에 직접 적은 관광지 12건
SPOTS = [
    make_spot(1, "성산일출봉", "관광지", "동부", ["바다", "오름", "사진"], False),
    make_spot(2, "만장굴", "관광지", "동부", [], True),
    make_spot(3, "협재해수욕장", "관광지", "서부", ["바다", "아이와"], False),
    make_spot(4, "천지연폭포", "관광지", "서귀포시", ["숲", "폭포"], False),
    make_spot(5, "오설록 티뮤지엄", "문화시설", "서부", ["박물관", "카페"], True),
    make_spot(6, "아쿠아플라넷 제주", "문화시설", "동부", ["아이와"], True),
    make_spot(7, "국립제주박물관", "문화시설", "제주시", ["박물관", "체험", "역사", "아이와"], True),
    make_spot(8, "사려니숲길", "관광지", "동부", ["숲"], False),
    make_spot(9, "새별오름", "관광지", "서부", ["오름"], False),
    make_spot(10, "카멜리아힐", "관광지", "서부", ["사진"], False),
    make_spot(11, "동문재래시장", "쇼핑", "제주시", ["시장"], False),
    make_spot(12, "흑돼지거리", "음식점", "제주시", [], False),
]


# 테스트 안에 직접 적은 오름 4곳 (필드는 schemas.Oreum 과 같음)
OREUMS = [
    {"id": 1, "osm_id": "node/1", "name": "다랑쉬오름", "name_en": "Darangswi Oreum", "lat": 33.477, "lng": 126.818, "ele": None, "kind": "peak"},
    {"id": 2, "osm_id": "node/2", "name": "새별오름", "name_en": None, "lat": 33.366, "lng": 126.357, "ele": 519, "kind": "peak"},
    {"id": 3, "osm_id": "node/3", "name": "성산일출봉", "name_en": None, "lat": 33.458, "lng": 126.942, "ele": 182, "kind": "volcano"},
    {"id": 4, "osm_id": "node/4", "name": "아끈다랑쉬", "name_en": None, "lat": 33.472, "lng": 126.823, "ele": 186, "kind": "peak"},
]
# 사진은 다랑쉬오름(1번)에만 있습니다. 나머지는 사진 없음(None)
for _o in OREUMS:
    _o |= {"image_url": None, "image_credit": None, "image_source_url": None}
OREUMS[0] |= {
    "image_url": "https://upload.wikimedia.org/darangswi.jpg",
    "image_credit": "홍길동 · CC BY-SA 4.0",
    "image_source_url": "https://commons.wikimedia.org/wiki/File:Darangswi.jpg",
}
PHOTO_KEYS = ("image_url", "image_credit", "image_source_url")


def make_course(course_id, name, oreum_id, distance, ascent, difficulty, start, kind="loop", via=None):
    """필드는 DB courses 표와 같습니다(목록용 열 + 길·높이)."""
    return {
        "id": course_id,
        "key": f"{kind}:test/{course_id}",
        "osm_access": [],
        "kind": kind,
        "name": name,
        "oreum_id": oreum_id,
        "via": via or [name.split()[0]],
        "distance_m": distance,
        "ascent_m": ascent,
        "max_grade": 8.0,
        "difficulty": difficulty,
        "start_lat": start[0],
        "start_lng": start[1],
        "path": [[start[1], start[0]], [start[1] + 0.01, start[0]], [start[1], start[0]]],
        "shape": [[start[1], start[0]], [start[1] + 0.01, start[0]], [start[1], start[0]]],
        "profile": [[0, 100], [100, 110], [200, 100]],
    }


# 테스트 안에 직접 적은 러닝 코스 4개 (거리 칩이 모두 다르게)
COURSES = [
    make_course(1, "다랑쉬오름 둘레 코스", 1, 4200, 120, "보통", (33.48, 126.82)),
    make_course(2, "새별오름 둘레 코스", 2, 2600, 20, "쉬움", (33.37, 126.36)),
    make_course(3, "성산일출봉 둘레 코스", 3, 7400, 40, "쉬움", (33.46, 126.94)),
    make_course(4, "다랑쉬오름 · 아끈다랑쉬 잇기 코스", 1, 11800, 420, "어려움", (33.47, 126.82),
                kind="link", via=["다랑쉬오름", "아끈다랑쉬"]),
]
LIST_KEYS = ("path", "profile")


class FakeRepo:
    def __init__(self):
        self.spots = [dict(spot) for spot in SPOTS]
        # 진짜 DB 처럼 숨김(hidden)·출처(source) 칸이 있습니다. 일반 목록·상세는 이 두 칸을 빼고 돌려줍니다.
        self.oreums = [dict(o) | {"hidden": False, "source": "osm"} for o in OREUMS]
        self.courses = [dict(c) for c in COURSES]
        self.chat_usage: dict[str, dict] = {}  # 기기 번호 → 사용량 한 줄
        self.reviews: list[dict] = []  # 코스 별점 후기 (진짜 DB 의 course_reviews 와 같은 칸)
        self._review_id = 0
        self.profiles: list[dict] = []  # 가입한 사람 (진짜 DB 의 profiles 와 같은 칸, 가입 순)

    def list_spots(self, page=1, size=20):
        start = (page - 1) * size
        return self.spots[start : start + size], len(self.spots)

    def get_spot(self, spot_id):
        return next((s for s in self.spots if s["id"] == spot_id), None)

    @staticmethod
    def _public(oreum):
        return {k: v for k, v in oreum.items() if k not in ("hidden", "source")}

    def list_oreums(self, q=""):
        found = [self._public(o) for o in self.oreums if q in o["name"] and not o["hidden"]]
        return sorted(found, key=lambda o: o["name"])

    def get_oreum(self, oreum_id):
        return next((self._public(o) for o in self.oreums if o["id"] == oreum_id and not o["hidden"]), None)

    def _with_oreum_photo(self, course):
        """진짜 repo 처럼 중심 오름의 사진 칸을 "oreum" 으로 붙입니다."""
        oreum = next(o for o in self.oreums if o["id"] == course["oreum_id"])
        return course | {"oreum": {k: oreum[k] for k in PHOTO_KEYS}}

    def list_courses(self):
        return [self._with_oreum_photo({k: v for k, v in c.items() if k not in LIST_KEYS}) for c in self.courses]

    def get_course(self, course_id):
        found = next((dict(c) for c in self.courses if c["id"] == course_id), None)
        return found and self._with_oreum_photo(found)

    def get_chat_usage(self, device_id):
        row = self.chat_usage.get(device_id)
        return dict(row) if row else None

    def save_chat_usage(self, row):
        self.chat_usage[row["device_id"]] = dict(row)

    # ---------- 코스 별점 후기 ----------
    def review_stats(self):
        stats: dict[int, dict] = {}
        for cid in {r["course_id"] for r in self.reviews}:
            ratings = [r["rating"] for r in self.reviews if r["course_id"] == cid]
            stats[cid] = {"rating_avg": round(sum(ratings) / len(ratings), 1), "review_count": len(ratings)}
        return stats

    def list_reviews(self, course_id, page=1, size=20):
        found = [dict(r) for r in self.reviews if r["course_id"] == course_id]
        found.sort(key=lambda r: (r["updated_at"], r["id"]), reverse=True)
        start = (page - 1) * size
        return found[start : start + size], len(found)

    def get_review(self, course_id, user_id):
        return next((dict(r) for r in self.reviews if r["course_id"] == course_id and r["user_id"] == user_id), None)

    def save_review(self, row):
        old = next((r for r in self.reviews if r["course_id"] == row["course_id"] and r["user_id"] == row["user_id"]), None)
        if old:
            old.update(row)
            return dict(old)
        self._review_id += 1
        new = {"id": self._review_id, "created_at": row["updated_at"]} | row
        self.reviews.append(new)
        return dict(new)

    def delete_review(self, course_id, user_id):
        self.reviews = [r for r in self.reviews if not (r["course_id"] == course_id and r["user_id"] == user_id)]

    # ---------- 관리자 ----------
    def add_profile(self, user_id, email, suspended=False):
        """테스트 준비용: 가입한 사람 한 명 (진짜 DB 에서는 가입할 때 트리거가 넣음)"""
        self.profiles.append({"id": user_id, "email": email, "suspended": suspended, "created_at": f"2026-12-0{len(self.profiles) + 1}T00:00:00+00:00"})

    def get_profile(self, user_id):
        return next(({"id": p["id"], "suspended": p["suspended"]} for p in self.profiles if p["id"] == user_id), None)

    def _admin_user(self, p):
        return dict(p) | {"review_count": sum(1 for r in self.reviews if r["user_id"] == p["id"])}

    def admin_list_users(self, q="", start=0, limit=21):
        found = [self._admin_user(p) for p in self.profiles if q.lower() in (p["email"] or "").lower()]
        return found[start : start + limit]

    def admin_get_user(self, user_id):
        return next((self._admin_user(p) for p in self.profiles if p["id"] == user_id), None)

    def set_suspended(self, user_id, suspended):
        for p in self.profiles:
            if p["id"] == user_id:
                p["suspended"] = suspended

    def admin_list_oreums(self, q="", hidden=None, start=0, limit=21):
        found = [dict(o) for o in sorted(self.oreums, key=lambda o: o["id"]) if q in o["name"] and (hidden is None or o["hidden"] == hidden)]
        return found[start : start + limit]

    def admin_get_oreum(self, oreum_id):
        return next((dict(o) for o in self.oreums if o["id"] == oreum_id), None)

    def insert_oreum(self, row):
        new_id = max(o["id"] for o in self.oreums) + 1
        new = {"id": new_id, "osm_id": row.pop("source_id"), "name_en": None, "ele": None, "hidden": False} | {k: None for k in PHOTO_KEYS} | row
        self.oreums.append(new)
        return dict(new)

    def update_oreum(self, oreum_id, fields):
        oreum = next(o for o in self.oreums if o["id"] == oreum_id)
        oreum.update(fields)
        return dict(oreum)
