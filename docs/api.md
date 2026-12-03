# API 명세 — 제주 한 바퀴

웹(Next.js)과 앱(Flutter)이 함께 쓰는 약속입니다. 서버(FastAPI)는 이 문서대로 응답합니다.

- 로컬 주소: `http://localhost:8000` (안드로이드 에뮬레이터에서는 `http://10.0.2.2:8000`)
- 직접 눌러 보기: `http://localhost:8000/docs`
- 모든 응답은 JSON, 오류는 `{ "detail": "설명" }`
- 로그인이 필요한 주소는 `Authorization: Bearer <Supabase 액세스 토큰>` 헤더가 있어야 하고, 없거나 틀리면 `401`

## 자료 모양

### Spot (관광지)

```json
{
  "id": 1,
  "title": "성산일출봉",
  "category": "관광지",
  "area": "동부",
  "address": "제주특별자치도 서귀포시 성산읍 일출로 284-12",
  "lat": 33.4581,
  "lng": 126.9426,
  "image_url": null,
  "image_credit": null,
  "image_source_url": null,
  "overview": "긴 소개 글",
  "one_liner": "한 줄 소개",
  "theme_tags": ["오름", "바다", "사진"],
  "indoor": false
}
```

- `image_url` 은 `null` 일 수 있습니다(화면은 대체 그림을 보여 줍니다). 값이 있으면 항상 `http` 로 시작하는 완성된 주소입니다. 우리 서버에 있는 사진은 요청이 들어온 서버 주소가 앞에 붙어 옵니다(예: `http://localhost:8000/photos/S001.jpg`, 에뮬레이터에서는 `http://10.0.2.2:8000/photos/S001.jpg`).
- `image_credit` 은 사진의 저작자와 라이선스입니다(예: `"홍길동 · CC BY-SA 4.0"`). 값이 있으면 **상세 화면의 사진 아래에 반드시 보여 줍니다.** `image_source_url` 이 있으면 그 글자를 원본 쪽으로 가는 링크로 만듭니다. 둘 다 `null` 일 수 있습니다.
- `category`: 관광지 · 문화시설 · 축제 · 레포츠 · 쇼핑 · 음식점
- `area`: 제주시 · 서귀포시 · 동부 · 서부

### Itinerary (일정)

```json
[
  {
    "day": 1,
    "date": "2026-12-01",
    "weather": "비",
    "items": [
      { "time": "오전", "spot_id": 12, "title": "아쿠아플라넷 제주", "reason": "비가 와도 즐길 수 있는 실내 코스" }
    ]
  }
]
```

- `time`: 오전 · 점심 · 오후 · 저녁
- `date`, `weather` 는 `null` 일 수 있습니다.

### Oreum (오름) — 주제: 오름 368 도장깨기

```json
{
  "id": 255,
  "osm_id": "node/330006952",
  "name": "성산일출봉",
  "name_en": "Seongsan Ilchulbong Peak",
  "lat": 33.458889,
  "lng": 126.940818,
  "ele": 182,
  "kind": "peak",
  "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/.../480px-....jpg",
  "image_credit": "홍길동 · CC BY-SA 4.0",
  "image_source_url": "https://commons.wikimedia.org/wiki/File:...jpg"
}
```

- 자료는 OpenStreetMap 에서 받은 제주의 봉우리·화산입니다(`supabase/seed_oreums.sql`, 397곳). **화면에 출처 "© OpenStreetMap 기여자"를 꼭 보여 줍니다.**
- 공식 "368개 오름" 목록이 아니라서 한라산 봉우리·바위 등 오름이 아닌 봉우리가 섞여 있고, 빠진 오름이 있을 수 있습니다.
- `osm_id`: 원본 번호. `https://www.openstreetmap.org/{osm_id}` 로 원본을 볼 수 있습니다.
- `ele`(해발 높이 m), `name_en` 은 `null` 일 수 있습니다. `kind`: `peak` · `volcano` · `hill`
- `image_url`·`image_credit`·`image_source_url`: 오름 사진(위키미디어 공용의 자유 라이선스 사진 또는 한국관광공사 포토코리아의 공공누리 1유형 사진). 없으면 셋 다 `null` → 화면은 대체 그림. **사진을 보여 줄 때 `image_credit`(저작자 · 라이선스)을 함께 보여 주고 `image_source_url` 로 원본을 연결합니다.** `api/sync_oreum_images.py` 로 받습니다.

### Course (오름 러닝 코스) — 서비스: 제주오름

목록(`CourseSummary`)에는 길·높이 자료가 없고, 한 곳(`Course`)에만 `path`·`profile` 이 더 들어 있습니다.

```json
{
  "id": 12,
  "kind": "loop",
  "name": "새별오름 둘레 코스",
  "oreum_id": 251,
  "via": ["새별오름"],
  "distance_m": 4820,
  "ascent_m": 96,
  "max_grade": 9.5,
  "difficulty": "보통",
  "minutes": 36,
  "kcal": 325,
  "start_lat": 33.3612,
  "start_lng": 126.3601,
  "away_m": 1830,
  "no": 12,
  "shape": [[126.3601, 33.3612], [126.3622, 33.3640]],
  "via_oreums": [{ "name": "새별오름", "lat": 33.3663, "lng": 126.3577 }],
  "access": "일부 통제",
  "access_notes": [
    { "text": "백약이오름 정상부 출입 제한(자연휴식년제) — 별도 고시까지", "source": "https://www.khan.co.kr/article/202412301352001", "checked": "2026-12-03" }
  ],
  "image_url": "https://upload.wikimedia.org/...jpg",
  "image_credit": "홍길동 · CC BY-SA 4.0",
  "image_source_url": "https://commons.wikimedia.org/wiki/File:...jpg",
  "path": [[126.3601, 33.3612], [126.3605, 33.3618]],
  "profile": [[0, 410], [100, 418]]
}
```

- `kind`: `loop`(오름 하나 둘레 한 바퀴) · `link`(가까운 오름 2~3곳을 잇는 한 바퀴). 출발점 = 도착점.
- `difficulty`: `쉬움` · `보통` · `어려움`. 1km 마다 오르는 높이로 정하고(22m↑ 보통, 35m↑ 어려움), 40% 넘는 아주 가파른 곳이 있으면 적어도 `보통`. (쉬움 > 보통 > 어려움 순으로 많게 — 2026-12-03 기준 214 · 176 · 95개)
- `minutes`(예상 분): 1km 6분 30초 + 오르막 20m 마다 1분. `kcal`: 몸무게 65kg 기준(65 × km × 1.036). 화면에 이 기준을 함께 적습니다.
- `max_grade`: 100m 간격 높이로 잰 가장 가파른 곳의 경사(%).
- `no`: 코스 고유 번호. 모든 코스를 제주시청(33.4996, 126.5312)에서 출발점까지 가까운 순으로 1번부터 매긴 값이라, 거르기·정렬·위치와 상관없이 늘 같습니다(화면의 번호 표지에 씀). 같은 거리면 `id` 작은 쪽이 앞.
- `away_m`: 요청에 `lat`·`lng` 을 주었을 때만 그 위치에서 출발점까지 곧은 거리(m). 없으면 `null`.
- `via_oreums`: 지나는 오름(`via`)의 이름과 꼭대기 위치. 코스 모양 그림에 오름(▲)을 표시할 때 씁니다. 같은 이름의 오름이 여럿이면 출발점에서 가장 가까운 곳(10km 안)이고, 못 찾은 이름은 빠집니다.
- `shape`: **그 코스의 실제 길 모양**을 48점 안팎으로 줄인 `[경도, 위도]` 목록(출발점부터 길을 따라 고르게). 목록에서도 오기 때문에 사진이 없는 코스는 이것으로 코스 모양 그림을 그립니다. 자세한 길은 상세의 `path`.
- `image_url`·`image_credit`·`image_source_url`: 중심 오름(`oreum_id`)의 사진. 모양·규칙은 `Oreum` 과 같고, 없으면 `null`.
- `access`: 지금 달려도 되는지. 아래 순서로 앞의 것이 이깁니다.
  - `출입 금지`: 지나는 오름 전체가 자연휴식년제 등으로 닫혀 있음(기한 안). 목록·추천에서 빼는 것이 좋습니다.
  - `사유지 주의`: 땅 주인이 출입을 막은 오름을 지나거나, OpenStreetMap 에 "출입 금지·사유"로 표시된 길을 100m 이상 지남.
  - `일부 통제`: 지나는 오름의 정상부 등 일부만 닫혀 있음(둘레 코스는 대개 지날 수 있음).
  - `확인됨`: 사람이 근거(공식 탐방로·실제 달린 기록 등)를 보고 달릴 수 있다고 확인한 코스.
  - `확인 안 됨`: 막혔다는 근거도, 확인한 근거도 없음. 지도 자료로 자동으로 만든 코스는 처음에 모두 이것입니다.
- `access_notes`: `access` 를 그렇게 정한 근거 목록. `text`(설명) · `source`(출처 주소, OSM 근거는 `"OpenStreetMap"`) · `checked`(확인한 날, `YYYY-MM-DD`). 근거가 없으면 `[]`.
  - 근거 표: 공고는 `api/services/access.py` 의 `NOTICES`, 사람 확인은 `VERIFIED`, OSM 은 `api/check_osm_access.py` 가 만든 `api/data/course_osm_access.json`(출처 © OpenStreetMap 기여자, ODbL).
- `path`: 길 `[경도, 위도]` 목록(GeoJSON 순서). `profile`: `[출발부터 거리 m, 높이 m]` 목록(100m 간격).
- 자료: 길 © OpenStreetMap 기여자(ODbL), 높이 AWS Terrain Tiles(Mapzen). `api/sync_courses.py` 로 만들어 `supabase/seed_courses.sql` 에 저장합니다.

## 주소 목록

| 방법 | 주소 | 로그인 | 설명 |
|---|---|---|---|
| GET | `/health` | - | `{ "status": "ok" }` |
| GET | `/status` | - | 무엇이 연결됐는지 (운영 확인용) |
| GET | `/meta` | - | 화면에서 쓰는 선택지 |
| GET | `/spots` | - | 관광지 목록 |
| GET | `/spots/{id}` | - | 관광지 한 곳 (없으면 404) |
| GET | `/oreums` | - | 오름 목록 (이름순, 이름 검색) |
| GET | `/oreums/{id}` | - | 오름 한 곳 (없으면 404) |
| GET | `/courses` | - | 오름 러닝 코스 목록 (거리 칩·정렬) |
| GET | `/courses/{id}` | - | 코스 한 곳, 길·높이 포함 (없으면 404) |
| GET | `/weather` | - | 제주시·서귀포시 오늘부터 4일 날씨 |
| POST | `/agent/plan` | - | AI 일정 짜기 |
| GET | `/me` | 필요 | 로그인한 사용자 |
| GET | `/me/favorites` | 필요 | 찜한 관광지 목록 |
| POST | `/me/favorites` | 필요 | 찜 추가 |
| DELETE | `/me/favorites/{spot_id}` | 필요 | 찜 삭제 |
| GET | `/me/trips` | 필요 | 저장한 일정 목록 |
| POST | `/me/trips` | 필요 | 일정 저장 |
| DELETE | `/me/trips/{id}` | 필요 | 일정 삭제 |

### GET /status

배포한 뒤 문제가 생기면 가장 먼저 여는 주소입니다. 키 값은 나오지 않고 "있다/없다"만 나옵니다.

```json
{ "database": "ok", "spots": 68, "ai": "ai", "login": "on", "photos": 55 }
```

- `database`: `ok` 또는 `error`(DB 주소·키가 틀렸거나 테이블이 없음). `error` 면 `spots` 는 `null`.
- `spots`: 관광지 수. `0` 이면 데이터를 아직 넣지 않은 것.
- `ai`: `ai`(AI 키가 있어 AI 로 일정을 짬) 또는 `rule`(키가 없어 규칙으로만 짬).
- `login`: `on` 또는 `off`(Supabase 설정이 비어 있음).
- `photos`: 서버에 들어 있는 사진 수.

### GET /meta

```json
{
  "themes": ["바다", "오름", "숲", "폭포", "박물관", "체험", "카페", "시장", "역사", "아이와", "사진", "드라이브"],
  "areas": ["제주시", "서귀포시", "동부", "서부"],
  "categories": ["관광지", "문화시설", "축제", "레포츠", "쇼핑", "음식점"]
}
```

### GET /spots

쿼리(모두 선택):

| 이름 | 예 | 뜻 |
|---|---|---|
| `q` | `폭포` | 이름·한 줄 소개에서 찾기 |
| `theme` | `바다` | 테마 태그 하나 |
| `area` | `동부` | 지역 |
| `category` | `관광지` | 분류 |
| `indoor` | `true` / `false` | 실내 / 실외 |
| `page` | `1` | 쪽 번호(1부터) |
| `size` | `20` | 한 쪽 개수(1~50, 기본 20) |

응답:

```json
{ "items": [ Spot, ... ], "total": 42, "page": 1, "size": 20 }
```

### GET /oreums

쿼리(선택): `q` — 이름 일부(예: `다랑쉬`, 30자까지, 앞뒤 빈칸 무시). 없으면 전체.
`has_course` — `true` 면 러닝 코스가 지나는 오름만(코스의 `via` 에 이름이 있는 오름). 검색 칸의 오름 추천 목록에 씁니다.

400곳 안팎이라 쪽을 나누지 않고 한 번에 이름순(가나다)으로 돌려줍니다.

```json
{ "items": [ Oreum, ... ], "total": 397, "source": "© OpenStreetMap 기여자 (ODbL)" }
```

- `source` 는 출처 표시 글입니다. 화면은 이 글을 그대로 보여 줍니다.

### GET /oreums/{id}

`Oreum` 하나. 없으면 `404` `{ "detail": "오름을 찾을 수 없습니다." }`

### GET /courses

쿼리(모두 선택):

| 이름 | 예 | 뜻 |
|---|---|---|
| `band` | `3-5` | 거리 칩: `0-3`(3km 미만) · `3-5` · `5-10` · `10-`(10km 이상). 없으면 전체 |
| `difficulty` | `쉬움` | `쉬움` · `보통` · `어려움` |
| `oreum_id` | `251` | 이 오름을 지나는 코스만(중심 오름 기준) |
| `q` | `새별` | 코스 이름·지나는 오름 이름에서 찾기(30자까지) |
| `lat`, `lng` | `33.4996`, `126.5312` | 내 위치. 둘 다 있어야 `away_m` 과 가까운 순이 됩니다 |
| `sort` | `near` | `near`(가까운 순, 기본) · `easy`(완만한 순: 1km 당 오르막) · `short`(짧은 순) · `long`(긴 순). 위치가 없는데 `near` 면 `easy` 로 정렬 |
| `size` | `30` | 개수(1~200, 기본 30) |
| `access` | `확인됨,확인 안 됨` | 이 출입 상태의 코스만 (쉼표로 구분). 예: `출입 금지` 를 빼고 보기. 모르는 값은 `422` |
| `ids` | `12,40,7` | 이 번호(`id`)의 코스만 (쉼표로 구분, 200개까지). 즐겨찾기·뛰어본 코스("내 코스")를 한 번에 받을 때. 숫자가 아닌 값은 `422` |

응답:

```json
{ "items": [ CourseSummary, ... ], "total": 512, "source": "길 © OpenStreetMap 기여자 (ODbL) · 높이 AWS Terrain Tiles(Mapzen)" }
```

- `total` 은 조건에 맞는 전체 수, `items` 는 그중 앞에서 `size` 개입니다.
- 잘못된 `band`·`sort`·`difficulty` 는 `422`.

### GET /courses/{id}

`Course` 하나(`path`·`profile` 포함). `lat`·`lng` 을 주면 `away_m` 도 채웁니다. 없으면 `404` `{ "detail": "코스를 찾을 수 없습니다." }`

### GET /weather

```json
{
  "rainy_today": true,
  "message": "오늘 제주는 비 소식이 있어요. 실내 코스를 추천해요.",
  "areas": [
    {
      "area": "제주시",
      "days": [
        { "date": "2026-12-01", "label": "비", "icon": "rain", "temp_min": 8.1, "temp_max": 12.4, "rain_prob": 80 }
      ]
    },
    { "area": "서귀포시", "days": [ ... ] }
  ]
}
```

- `icon`: `sun` · `cloud` · `rain` · `snow` · `fog`
- `days` 는 오늘부터 4일. 날씨 서비스가 응답하지 않으면 `503`.

### POST /agent/plan

요청:

```json
{ "message": "부모님과 2박 3일, 많이 걷지 않는 코스", "days": 2, "companions": "부모님", "start_date": "2026-12-01" }
```

- `message` 필수(1~500자). `days` 1~3(기본 2). `companions`, `start_date` 는 선택.

응답:

```json
{
  "mode": "ai",
  "answer": "짧은 설명 글",
  "itinerary": [ ... Itinerary ... ],
  "sources": [ Spot, ... ]
}
```

- `mode`: `ai`(AI 가 짠 일정) 또는 `rule`(AI 를 쓸 수 없을 때 규칙으로 짠 일정). 화면은 `rule` 일 때 "간단 추천" 표시를 붙입니다.
- `sources` 는 일정에 나온 관광지입니다. 일정의 `spot_id` 는 항상 `sources` 안에 있습니다.
- 하루 안의 항목은 오전 → 점심 → 오후 → 저녁 순으로 옵니다.
- 글에서 말한 관광지는 먼저 넣습니다(규칙 방식은 하루 3곳까지). 다 넣지 못하면 `answer` 에 넣지 못한 곳을 적어 줍니다.

### GET /me

```json
{ "id": "사용자 UUID", "email": "user@example.com" }
```

### 찜

- `GET /me/favorites` → `[ Spot, ... ]` (최근에 찜한 순)
- `POST /me/favorites` 요청 `{ "spot_id": 12 }` → `201` `{ "spot_id": 12 }` (이미 찜했어도 201, 없는 관광지면 404)
- `DELETE /me/favorites/12` → `204` (본문 없음)

### 저장한 일정

- `GET /me/trips` → `[ { "id": 3, "title": "부모님과 제주", "itinerary": [ ... ], "created_at": "2026-12-01T03:00:00+00:00" } ]`
- `POST /me/trips` 요청 `{ "title": "부모님과 제주", "itinerary": [ ... ] }` → `201` 저장된 일정
- `DELETE /me/trips/3` → `204` (내 일정이 아니면 404)
