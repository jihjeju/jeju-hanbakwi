"""주고받는 자료의 모양. docs/api.md 와 같아야 합니다."""

from typing import Literal

from pydantic import BaseModel, Field


class Spot(BaseModel):
    id: int
    title: str
    category: str
    area: str
    address: str = ""
    lat: float | None = None
    lng: float | None = None
    image_url: str | None = None
    image_credit: str | None = None       # 사진 출처 표시 (저작자 · 라이선스)
    image_source_url: str | None = None   # 사진 원본 설명 쪽 주소
    overview: str = ""
    one_liner: str = ""
    theme_tags: list[str] = []
    indoor: bool = False


class SpotList(BaseModel):
    items: list[Spot]
    total: int
    page: int
    size: int


class Meta(BaseModel):
    themes: list[str]
    areas: list[str]
    categories: list[str]


class Oreum(BaseModel):
    """오름 한 곳 (주제: 오름 368 도장깨기). 자료: OpenStreetMap 기여자(ODbL)."""

    id: int
    osm_id: str                  # OpenStreetMap 원본 번호 (예: "node/123"). 원본 확인 링크에 씁니다.
    name: str
    name_en: str | None = None
    lat: float
    lng: float
    ele: int | None = None       # 해발 높이(m), 모르면 None
    kind: str = "peak"           # peak · volcano · hill
    image_url: str | None = None          # 오름 사진(위키미디어 공용 자유 라이선스)
    image_credit: str | None = None       # 저작자 · 라이선스 (사진과 함께 꼭 보여 줌)
    image_source_url: str | None = None   # 사진 원본 설명 쪽 주소


class OreumList(BaseModel):
    items: list[Oreum]
    total: int
    source: str                  # 출처 표시 글 (화면에 꼭 보여 줍니다)


class OreumPoint(BaseModel):
    """오름 도장 지도의 점 하나 (번호·이름·꼭대기 위치만)"""

    id: int
    name: str
    lat: float
    lng: float


class OreumPointList(BaseModel):
    items: list[OreumPoint]
    total: int
    source: str                  # 출처 표시 글 (화면에 꼭 보여 줍니다)


class ViaOreum(BaseModel):
    """코스가 지나는 오름 하나 (코스 모양 그림에 ▲ 로 표시)"""

    name: str
    lat: float
    lng: float


class AccessNote(BaseModel):
    """출입 상태를 그렇게 정한 근거 하나"""

    text: str                    # 설명
    source: str                  # 출처 주소 (OSM 근거는 "OpenStreetMap")
    checked: str                 # 확인한 날 YYYY-MM-DD


class CourseSummary(BaseModel):
    """오름 러닝 코스 (목록용 — 길·높이 자료 없음). 서비스: 제주오름"""

    id: int
    kind: str                    # loop(오름 둘레) · link(오름 잇기)
    name: str
    oreum_id: int                # 중심 오름
    via: list[str] = []          # 지나는 오름 이름들
    distance_m: int
    ascent_m: int                # 오르막 합계
    max_grade: float             # 가장 가파른 곳 경사(%)
    difficulty: str              # 쉬움 · 보통 · 어려움
    minutes: int                 # 예상 시간(분)
    kcal: int                    # 예상 칼로리(65kg 기준)
    start_lat: float             # 출발점 = 도착점
    start_lng: float
    away_m: int | None = None    # 요청한 위치에서 출발점까지(위치를 줬을 때만)
    no: int = 0                  # 고유 번호: 제주시청에서 가까운 순 1번부터 (거르기·정렬과 상관없이 늘 같음)
    via_oreums: list[ViaOreum] = []       # 지나는 오름의 이름·꼭대기 위치
    shape: list[list[float]] = []         # 코스 실제 길을 48점 안팎으로 줄인 것 [[경도, 위도], ...] (모양 그림용)
    access: str = "확인 안 됨"            # 출입 금지 · 사유지 주의 · 일부 통제 · 확인됨 · 확인 안 됨
    access_notes: list[AccessNote] = []   # 그렇게 정한 근거
    image_url: str | None = None          # 중심 오름의 사진 (없으면 None)
    image_credit: str | None = None
    image_source_url: str | None = None
    rating_avg: float | None = None       # 후기 별점 평균 (후기 없으면 None)
    review_count: int = 0                 # 후기 수


class ShortOption(BaseModel):
    """코스를 짧게 줄인 왕복 버전 하나 (숫자만 — 길은 GET /courses/{id}/short 로)"""

    km: int
    distance_m: int
    ascent_m: int
    max_grade: float
    difficulty: str
    minutes: int
    kcal: int


class Course(CourseSummary):
    """코스 한 곳 — 길과 높이 자료까지"""

    path: list[list[float]]      # [[경도, 위도], ...]
    profile: list[list[float]]   # [[출발부터 거리 m, 높이 m], ...]
    short_km: int | None = None  # 짧게 줄인 코스면 그 km (원래 코스는 None)
    short_options: list[ShortOption] = []  # 짧게 줄여 달릴 수 있는 버전들 (원래 코스에만)


class CourseList(BaseModel):
    items: list[CourseSummary]
    total: int
    next_cursor: str | None = None   # 다음 묶음 자리. 화면은 뜻을 풀지 않고 그대로 cursor 로 돌려보냄. 끝이면 None
    source: str                  # 출처 표시 글 (화면에 꼭 보여 줍니다)


class User(BaseModel):
    """로그인한 사용자 — Supabase 가 토큰을 확인해 준 값만 담습니다(auth.py)."""

    id: str
    email: str | None = None


# 코스 별점 후기 — docs/api.md "코스 별점 후기"
class ReviewIn(BaseModel):
    """후기 쓰기·고치기 요청. 0.5 단위 확인은 services/reviews.py 에서 합니다."""

    rating: float = Field(ge=0, le=5)
    body: str = Field(default="", max_length=500)
    nickname: str = Field(default="", max_length=20)


class Review(BaseModel):
    id: int
    course_id: int
    nickname: str
    rating: float
    body: str
    created_at: str
    updated_at: str
    mine: bool = False


class ReviewList(BaseModel):
    items: list[Review]
    total: int
    rating_avg: float | None = None
    review_count: int = 0
    mine: Review | None = None


# 로그인한 사람 · 관리자 — docs/api.md "GET /me", "관리자 주소"
class Me(BaseModel):
    id: str
    email: str | None = None
    is_admin: bool = False       # 화면은 관리자 메뉴를 보일지만 정함 (막는 일은 서버가 함)
    suspended: bool = False      # 정지된 계정이면 후기를 쓰거나 고치지 못함


class AdminUser(BaseModel):
    id: str
    email: str | None = None
    suspended: bool
    created_at: str
    review_count: int = 0


class AdminUserList(BaseModel):
    items: list[AdminUser]
    next_cursor: str | None = None   # 다음 묶음 자리. 화면은 뜻을 풀지 않고 그대로 cursor 로 돌려보냄


class SuspendIn(BaseModel):
    suspended: bool


class AdminOreum(Oreum):
    hidden: bool = False             # 숨긴 오름 (일반 목록·상세에 안 나옴)
    source: str = "osm"              # osm · admin


class AdminOreumList(BaseModel):
    items: list[AdminOreum]
    next_cursor: str | None = None


class AdminOreumIn(BaseModel):
    """오름 추가·수정 요청. 모든 칸이 선택이고, 필수 칸·제주 안 좌표 검사는 services/admin.py 가 합니다.
    수정은 "보낸 칸만" 고치므로, 보내지 않은 칸과 null 로 보낸 칸을 구별합니다(model_dump(exclude_unset=True))."""

    name: str | None = None
    name_en: str | None = None
    lat: float | None = None
    lng: float | None = None
    ele: float | None = None
    kind: str | None = None
    image_url: str | None = None
    image_credit: str | None = None
    image_source_url: str | None = None
    hidden: bool | None = None


# 아트런 (제주 도형 GPS 아트 코스) — docs/api.md "아트런"
class ArtShape(BaseModel):
    key: str
    name: str
    words: list[str]
    outline: list[list[float]]


class ArtZone(BaseModel):
    key: str
    name: str
    lat: float
    lng: float


class ArtCandidate(BaseModel):
    rank: int
    score: int
    distance_m: int
    big_road_pct: int | None  # None: 차도 자료 범위 밖(내 위치 아트런)
    minutes: int
    kcal: int
    start_lat: float
    start_lng: float
    path: list[list[float]]
    target: list[list[float]]


class ArtShapes(BaseModel):
    shapes: list[ArtShape]
    zones: list[ArtZone]


class ArtRun(BaseModel):
    shape: ArtShape
    zone: ArtZone
    candidates: list[ArtCandidate]
    source: str


# 러닝 코스 코치 챗봇 — docs/api.md "POST /chat"
class ChatTurn(BaseModel):
    """앞선 대화 한 줄. 화면이 최근 몇 개만 보내고, 서버는 저장하지 않습니다."""

    role: Literal["user", "bot"]
    text: str = Field(max_length=600)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=300)
    history: list[ChatTurn] = Field(default=[], max_length=20)  # 서버는 최근 6개만 씀
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)


class ChatConditions(BaseModel):
    """질문에서 읽어 낸 조건. 모르는 칸은 "" 또는 None."""

    band: str = ""               # 거리 칩 (0-3 · 3-5 · 5-10 · 10-)
    difficulty: str = ""         # 쉬움 · 보통 · 어려움
    area: str = ""               # 제주시 · 서귀포시 · 동부 · 서부
    max_minutes: int | None = None
    keyword: str = ""            # 오름 이름 일부


class ChatCourse(CourseSummary):
    reason: str = ""             # 고른 이유 한 문장


class ChatUsageNow(BaseModel):
    free_total: int              # 기기마다 무료 횟수 (3)
    free_left: int               # 남은 무료 횟수
    own_key: bool                # 이번 질문에 본인 키를 썼는지


class ChatReply(BaseModel):
    mode: Literal["ai", "rule"]  # rule = AI 를 못 써서 규칙으로 고른 대체 답
    answer: str
    conditions: ChatConditions
    courses: list[ChatCourse]
    usage: ChatUsageNow
    notice: str = ""             # 화면에 따로 알릴 글 (본인 키로 AI 를 못 불렀을 때 등)


class ChatUsage(BaseModel):
    free_total: int
    free_left: int
    ai: Literal["ai", "rule"]    # 서버에 AI 키가 있는지


class Status(BaseModel):
    database: Literal["ok", "error"]
    courses: int | None
    ai: Literal["ai", "rule"]


# ---- 오늘 달리기 날씨 (GET /weather) ----
WeatherIcon = Literal["sun", "cloud", "rain", "snow", "fog", "storm"]


class WeatherNow(BaseModel):
    time: str                    # 2026-12-03T15:00 (제주 시각)
    label: str                   # 구름 조금
    icon: WeatherIcon
    temp: float | None           # °C
    feels: float | None          # 체감 °C
    wind_ms: float | None        # 바람 m/s
    gust_ms: float | None        # 돌풍 m/s
    rain_prob: int | None        # 강수 확률 %


class WeatherHour(BaseModel):
    time: str
    label: str
    icon: WeatherIcon
    temp: float | None
    wind_ms: float | None
    rain_prob: int | None


class SunTimes(BaseModel):
    sunrise: str                 # 2026-12-03T07:22 (제주 시각)
    sunset: str


class Weather(BaseModel):
    now: WeatherNow
    hours: list[WeatherHour]     # 앞으로 6시간
    level: Literal["good", "caution", "bad"]  # 달리기 좋음 · 조심 · 오늘은 쉬기 권함
    advice: str                  # 그 까닭 한 줄
    sun: SunTimes | None = None  # 오늘 일출·일몰 (모르면 None)
    source: str                  # 출처 (꼭 보여 줌)


class TodayCourses(BaseModel):
    """첫 화면 "오늘 달리기 좋은 코스" (GET /courses/today)"""

    level: Literal["good", "caution", "bad"]  # 기준 위치 날씨의 달리기 판단
    reason: str                  # 그 코스들을 고른 까닭 한 줄
    now: WeatherNow
    items: list[CourseSummary]   # 3개까지
    source: str                  # 날씨 출처 (꼭 보여 줌)


# ---- 출발점 근처 편의시설 (GET /nearby) ----
class NearbyPlace(BaseModel):
    kind: Literal["parking", "toilet", "bus_stop"]  # 주차장 · 화장실 · 버스 정류장
    name: str
    lat: float
    lng: float
    distance_m: int              # 출발점에서 곧은 거리


class Nearby(BaseModel):
    items: list[NearbyPlace]     # 가까운 순, 종류마다 3곳까지
    radius_m: int
    source: str                  # 출처 (꼭 보여 줌)
