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
  "rating_avg": 4.5,
  "review_count": 3,
  "path": [[126.3601, 33.3612], [126.3605, 33.3618]],
  "profile": [[0, 410], [100, 418]],
  "short_km": null,
  "short_options": [
    { "km": 2, "distance_m": 2000, "ascent_m": 30, "max_grade": 6.0, "difficulty": "쉬움", "minutes": 15, "kcal": 135 },
    { "km": 3, "distance_m": 3000, "ascent_m": 72, "max_grade": 9.5, "difficulty": "보통", "minutes": 23, "kcal": 202 }
  ]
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
- `rating_avg`: 이 코스 후기 별점의 평균(소수 첫째 자리까지 반올림). 후기가 없으면 `null`. `review_count`: 후기 수(없으면 `0`).
- `path`: 길 `[경도, 위도]` 목록(GeoJSON 순서). `profile`: `[출발부터 거리 m, 높이 m]` 목록(100m 간격).
- `short_km`: 짧게 줄인 코스(`GET /courses/{id}/short`)면 그 km, 원래 코스면 `null`.
- `short_options`: 이 코스를 짧게 줄여 달릴 수 있는 버전들(원래 코스에만, 줄인 코스에서는 `[]`). 아래 `GET /courses/{id}/short` 참고.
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
| GET | `/oreums/points` | - | 러닝 코스가 지나는 오름의 번호·이름·위치만 (오름 도장 지도) |
| GET | `/oreums/{id}` | - | 오름 한 곳 (없으면 404) |
| GET | `/courses` | - | 오름 러닝 코스 목록 (거리 칩·정렬) |
| GET | `/courses/today` | - | 오늘 달리기 좋은 코스 3개 · 고른 까닭 한 줄 (기준 위치 날씨로) |
| GET | `/courses/{id}` | - | 코스 한 곳, 길·높이 포함 (없으면 404) |
| GET | `/courses/{id}/short` | - | 코스를 짧게 줄인 왕복 버전 (`km`) |
| GET | `/courses/{id}/reviews` | 선택 | 코스 별점 후기 목록 (로그인했으면 내 후기도) |
| PUT | `/courses/{id}/reviews/mine` | 필요 | 내 후기 쓰기·고치기 (한 코스에 한 사람 하나) |
| DELETE | `/courses/{id}/reviews/mine` | 필요 | 내 후기 지우기 |
| GET | `/artrun/shapes` | - | 아트런: 제주 도형·아트런 가능 구역 목록 |
| GET | `/artrun/random` | - | 아트런: 아무 도형이나 골라 도로에 맞춘 코스 후보 3개 ("코스 생성하기") |
| GET | `/artrun` | - | 아트런: 고른 도형(또는 단어)·구역의 코스 후보 3개 |
| GET | `/artrun/near` | - | 아트런: 내 위치를 출발점으로 아무 도형이나 바로 그린 코스 후보 (최대 3개) |
| POST | `/chat` | - | 러닝 코스 코치 챗봇: 말로 조건을 주면 DB 코스 중 2~3개 추천 (기기 번호 필요, 무료 3번 뒤엔 본인 키) |
| GET | `/chat/usage` | - | 코치 챗봇: 이 기기의 남은 무료 횟수 |
| GET | `/weather` | - | 코스 출발점의 지금 날씨와 앞으로 6시간 · 달리기 좋은지 한 줄 안내 |
| GET | `/nearby` | - | 코스 출발점 근처(1km 안)의 주차장 · 화장실 · 버스 정류장 |
| POST | `/agent/plan` | - | AI 일정 짜기 |
| GET | `/me` | 필요 | 로그인한 사용자 (관리자인지 · 정지됐는지) |
| GET | `/admin/users` | 관리자 | 사용자 목록 (후기 수, 검색 · 나눠 받기) |
| PATCH | `/admin/users/{id}` | 관리자 | 이용 정지 / 해제 |
| GET | `/admin/oreums` | 관리자 | 오름 목록 (숨긴 곳 포함, 검색 · 나눠 받기) |
| POST | `/admin/oreums` | 관리자 | 오름 추가 |
| PATCH | `/admin/oreums/{id}` | 관리자 | 오름 수정 · 숨김 · 다시 보이기 |
| GET | `/me/favorites` | 필요 | 찜한 관광지 목록 |
| POST | `/me/favorites` | 필요 | 찜 추가 |
| DELETE | `/me/favorites/{spot_id}` | 필요 | 찜 삭제 |
| GET | `/me/trips` | 필요 | 저장한 일정 목록 |
| POST | `/me/trips` | 필요 | 일정 저장 |
| DELETE | `/me/trips/{id}` | 필요 | 일정 삭제 |

### GET /status

배포한 뒤 문제가 생기면 가장 먼저 여는 주소입니다. 키 값은 나오지 않고 "있다/없다"만 나옵니다.

```json
{ "database": "ok", "courses": 485, "ai": "ai" }
```

- `database`: `ok` 또는 `error`(DB 주소·키가 틀렸거나 테이블이 없음). `error` 면 `courses` 는 `null`.
- `courses`: 러닝 코스 수. `0` 이면 데이터를 아직 넣지 않은 것.
- `ai`: `ai`(Gemini 키가 있어 챗봇이 AI 로 답함) 또는 `rule`(키가 없어 규칙으로만 답함).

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

### GET /oreums/points

"오름 도장 지도"(내 코스 화면)에 쓰는 가벼운 목록. 러닝 코스가 실제로 지나는 오름만, 번호·이름·꼭대기 위치만 돌려줍니다(이름순).

```json
{ "items": [ { "id": 251, "name": "새별오름", "lat": 33.3663, "lng": 126.3577 }, ... ], "total": 320, "source": "© OpenStreetMap 기여자 (ODbL)" }
```

- 어느 오름을 지나는지는 코스의 `via_oreums` 와 같은 방법으로 정합니다(같은 이름이면 출발점에서 가장 가까운 곳, 10km 안). 그래서 `via_oreums` 의 위치와 이 목록의 위치가 똑같고, 화면은 이름+위치로 맞춰 봅니다.
- `GET /oreums?has_course=true` 는 이름만 맞으면 넣어서(같은 이름의 먼 오름도 들어감) "N개 중 M개"의 N 으로 쓰기엔 많습니다. 이 주소는 실제로 코스가 지나는 곳만 셉니다.

### GET /oreums/{id}

관리자가 숨긴 오름은 `/oreums` · `/oreums/points` · 코스의 `via_oreums` 에 나오지 않고, 이 주소도 `404` 입니다.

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
| `sort` | `near` | `near`(가까운 순, 기본) · `easy`(완만한 순: 1km 당 오르막) · `short`(짧은 순) · `long`(긴 순) · `no`(번호 순: `no` 작은 것부터) · `name`(가나다 순: 코스 이름) · `rating`(별점 순: 평균 높은 것부터, 같으면 후기 많은 것, 후기 없는 코스는 맨 뒤). 위치가 없는데 `near` 면 `easy` 로 정렬 |
| `fav` | `12,40` | 즐겨찾기(♥)한 코스 번호(`id`, 쉼표로 구분, 200개까지). 이 코스들을 **맨 위**에 둡니다. 맨 위 묶음 안에서도, 그 아래 나머지 안에서도 `sort` 순서를 그대로 지킵니다. 거르기 조건은 똑같이 적용됩니다(맞지 않는 즐겨찾기는 나오지 않음). 숫자가 아닌 값은 `422` |
| `size` | `20` | 한 번에 받을 개수(1~200, 기본 30). 목록 화면은 `20` 을 씁니다(200 은 "내 코스" `ids` 를 한 번에 받을 때만) |
| `cursor` | `20` | 앞 응답의 `next_cursor` 를 그대로(처음에는 보내지 않음). 숫자가 아닌 값은 `422` |
| `access` | `확인됨,확인 안 됨` | 이 출입 상태의 코스만 (쉼표로 구분). 예: `출입 금지` 를 빼고 보기. 모르는 값은 `422` |
| `ids` | `12,40,7` | 이 번호(`id`)의 코스만 (쉼표로 구분, 200개까지). 즐겨찾기·뛰어본 코스("내 코스")를 한 번에 받을 때. 숫자가 아닌 값은 `422` |

응답:

```json
{ "items": [ CourseSummary, ... ], "total": 512, "next_cursor": "20", "source": "길 © OpenStreetMap 기여자 (ODbL) · 높이 AWS Terrain Tiles(Mapzen)" }
```

- `total` 은 조건에 맞는 전체 수, `items` 는 그중 `cursor` 자리부터 `size` 개입니다.
- **커서로 나눠 받기**: 처음엔 `cursor` 없이 부르고, "더 보기"는 같은 조건(검색어·칩·정렬·위치·`fav`)에 앞 응답의 `next_cursor` 만 더해 부릅니다. `next_cursor` 는 글자(뜻은 서버만 앎)이고, 끝이면 `null`. 끝까지 받으면 개수가 `total` 과 같고 겹치거나 빠지는 코스가 없습니다(같은 조건이면 순서가 늘 같음).
- 검색어·칩·정렬·위치·즐겨찾기가 바뀌면 화면은 받은 목록과 cursor 를 버리고 처음부터 받습니다.
- 잘못된 `band`·`sort`·`difficulty` 는 `422`.

### GET /courses/{id}

`Course` 하나(`path`·`profile` 포함). `lat`·`lng` 을 주면 `away_m` 도 채웁니다. 없으면 `404` `{ "detail": "코스를 찾을 수 없습니다." }`

### GET /courses/{id}/short

코스를 짧게 줄인 버전. 쿼리 `km`(1~20, 필수), `lat`·`lng`(선택, `away_m` 용).
`Course` 와 같은 모양이고 `id`·`name` 은 원래 코스 그대로, `short_km` 에 고른 km, `short_options` 는 `[]` 입니다.

- 만드는 법(왕복): 출발점에서 코스 길을 따라 `km` 의 절반만큼 가서 같은 길로 되돌아옵니다. 출발점 = 도착점은 그대로.
  시계·반시계 두 방향을 모두 계산해 오르막(`ascent_m`)이 적은 쪽을 고릅니다(같으면 원래 방향).
- `path`·`profile`·`shape`·`distance_m`·`ascent_m`·`max_grade`·`difficulty`·`minutes`·`kcal` 은 줄인 길로 다시 계산합니다.
  난이도 규칙은 원래 코스와 같아서, 짧아도 오르막이 몰려 있으면 `보통`·`어려움` 일 수 있습니다.
- `short_options` 의 후보 km: 1·2·3·5·7·10 중 원래 거리의 85% 보다 짧은 것. 각 항목은 이 주소가 돌려줄 값과 같습니다.
- 원래 거리의 85% 이상인 `km` 는 `422` `{ "detail": "원래 코스보다 짧은 거리를 골라 주세요." }`. 코스가 없으면 `404`.

### 코스 별점 후기

로그인(구글)한 사람만 씁니다. **한 사람은 한 코스에 후기 하나**만 남기고, 다시 쓰면 그 후기가 고쳐집니다. 사진 첨부는 아직 없습니다.

`Review` 모양:

```json
{ "id": 7, "course_id": 12, "nickname": "새별러너", "rating": 4.5, "body": "해 질 녘에 달리기 좋아요", "created_at": "2026-12-03T09:00:00+00:00", "updated_at": "2026-12-03T09:00:00+00:00", "mine": false }
```

- `rating`: `0` ~ `5`, `0.5` 단위(0, 0.5, 1, …, 5).
- `nickname`: 글쓴이가 정한 이름(20자까지, 비우면 `러너`). 이메일·사용자 ID 는 내보내지 않습니다.
- `body`: 짧은 글(500자까지, 비워도 됨).
- `mine`: 로그인한 사람 자신의 후기인지.

**GET /courses/{id}/reviews** — 쿼리 `page`(1부터, 기본 1), `size`(1~50, 기본 20). 최근에 쓰거나 고친 순.

```json
{ "items": [ Review, ... ], "total": 3, "rating_avg": 4.2, "review_count": 3, "mine": Review 또는 null }
```

- `Authorization` 헤더가 있으면 `mine` 에 내 후기를 채웁니다(없거나 틀려도 `401` 을 내지 않고 `mine` 만 `null`).
- 코스가 없으면 `404`.

**PUT /courses/{id}/reviews/mine** (로그인 필요) — 요청 `{ "rating": 4.5, "body": "좋아요", "nickname": "새별러너" }` → `200` 저장된 `Review`.

- `rating` 이 0~5 가 아니거나 0.5 단위가 아니면 `422`. `body` 500자, `nickname` 20자를 넘으면 `422`.
- 토큰이 없거나 틀리면 `401`, 코스가 없으면 `404`.
- 관리자가 이용 정지한 계정이면 `403` `{ "detail": "이용이 정지된 계정이라 후기를 쓸 수 없어요." }`.

**DELETE /courses/{id}/reviews/mine** (로그인 필요) → `204` (본문 없음, 후기가 없어도 `204`).

### 아트런 (제주 도형 GPS 아트 코스) — 서비스: 제주오름

"코스 생성하기"를 누르면 제주 도형(귤 · 돌하르방 · 조랑말 · 동백 …) 하나를 골라, 그 모양을 실제 걷는 길 위에 그리는 러닝 코스를 보여 줍니다.

- 도형은 사람이 미리 그린 한붓그리기 그림(`outline`, 0~1 좌표, y 는 위쪽이 큼)입니다. AI 가 좌표를 지어내면 길과 맞지 않아서 쓰지 않습니다.
- 코스는 `api/make_artrun.py` 가 미리 찾아 `api/data/artrun.json` 에 둡니다: 구역마다 도형의 크기·회전·위치를 바꿔 가며 길(OpenStreetMap)에 가장 잘 겹치는 자리를 찾고, 걷는 길찾기(OSRM)로 잇습니다. (무료 길찾기 서버를 요청마다 부르지 않으려고 미리 계산)
- 아트런 가능 구역(`zones`): 길이 촘촘한 시내만. 중산간은 길이 듬성듬성해 도형이 뭉개져서 뺐습니다.
- 차도(큰길) 비율 40% 넘는 후보는 뺍니다.

`ArtShape`

```json
{ "key": "gyul", "name": "귤", "words": ["귤", "감귤", "밀감"], "outline": [[0.5, 0.95], [0.6, 0.93]] }
```

`ArtZone`

```json
{ "key": "yeondong", "name": "제주시 연동·노형", "lat": 33.488, "lng": 126.49 }
```

`ArtCandidate` (후보 하나 — 완성도 높은 순)

```json
{
  "rank": 1,
  "score": 78,
  "distance_m": 6230,
  "big_road_pct": 12,
  "minutes": 40,
  "kcal": 420,
  "start_lat": 33.4871,
  "start_lng": 126.4893,
  "path": [[126.4893, 33.4871], [126.4901, 33.4875]],
  "target": [[126.4890, 33.4880], [126.4950, 33.4880]]
}
```

- `score`(완성도 %): 도형 선(`target`)과 실제 길(`path`)이 40m 안으로 겹치는 정도. 도형을 얼마나 따라가는지(재현율)와 길이 도형 밖으로 얼마나 새는지(정밀도)를 함께 봅니다(F1 × 100).
- `big_road_pct`(차도 비율 %): 길 중 큰 차도(OSM `trunk`·`primary`·`secondary`·`tertiary`) 위를 달리는 비율. `/artrun/near` 는 받아 둔 길 자료(시내 3구역) 밖이면 `null`(확인 안 됨).
- `minutes`·`kcal`: 코스와 같은 기준(1km 6분 30초, 65kg). 오르막은 넣지 않습니다.
- `path`: 실제 달릴 길 `[경도, 위도]`. `target`: 원래 도형을 그 자리에 놓은 선(화면에 점선으로 겹쳐 보여 줌).

### GET /artrun/shapes

```json
{ "shapes": [ ArtShape, ... ], "zones": [ ArtZone, ... ] }
```

### GET /artrun/random

쿼리(모두 선택): `zone`(구역 key, 없으면 아무 구역), `exclude`(이 도형 key 는 빼고 — "다시 생성" 때 같은 도형이 또 나오지 않게).

### GET /artrun

쿼리: `shape`(도형 key) 또는 `word`(단어, 예: `감귤` → 귤) 중 하나, `zone`(없으면 첫 구역).

응답(`/artrun/random` 과 같음):

```json
{ "shape": ArtShape, "zone": ArtZone, "candidates": [ ArtCandidate, ArtCandidate, ArtCandidate ], "source": "길 © OpenStreetMap 기여자 (ODbL) · 길찾기 OSRM" }
```

- 맞는 도형이 없는 단어 · 모르는 도형·구역은 `404` `{ "detail": "…" }`. 단어가 없으면 도형 이름을 안내합니다.
- 그 구역에 맞는 후보가 없으면 `candidates` 가 `[]`.

### GET /artrun/near

쿼리: `lat`·`lng`(내 위치, 제주도 안 — 밖이면 `422`), `exclude`(이 도형 key 는 빼고 — "아트런 만들기"를 다시 눌렀을 때 같은 도형이 또 나오지 않게).

- 누를 때마다 서버가 도형 하나를 아무거나 골라, 내 위치가 도형 위의 한 점이 되게 크기(시내 2.6~4.2km — 크게 그려야 골목 어긋남이 덜 보여 완성도가 오름, 길이 듬성듬성한 곳은 1.5~2.6km)·회전을 바꿔 놓고 걷는 길찾기(OSRM)로 바로 잇습니다. 네 자리를 이어 보고 완성도 높은 순으로 최대 3개. 그 도형으로 하나도 못 만들면 다른 도형으로 한 번 더(몇 초~20초).
- 시내(받아 둔 길 자료 `data/artrun_roads.json` 범위 — 연동·노형, 원도심·이도, 서귀포 시내)에서는 길찾기 전에 자리 160개를 길 자료에 대 보고 길에 가장 잘 붙는 네 자리만 잇습니다. 그 밖은 아무 자리 네 개.
- 길찾기가 경유지를 옆 골목에 붙여 생긴 "들어갔다 같은 길로 나오는" 곁가지는 잘라 냅니다.
- 응답은 `/artrun` 과 같고 `zone` 은 `{ "key": "near", "name": "내 위치", "lat": …, "lng": … }`. 후보의 출발점(`path` 첫 점)이 내 위치(가까운 길 위)입니다.
- 위치는 계산에만 쓰고 저장하지 않습니다. 화면은 약 10m 단위(소수 넷째 자리)로 줄여 보냅니다.
- 길을 하나도 잇지 못하면 `candidates` 가 `[]`, 길찾기 서버가 응답하지 않으면 `503`.

### POST /chat

러닝 코스 코치 챗봇. 말로 조건을 주면("초보인데 1시간 안쪽, 제주시 근처, 오르막 적은 코스") **DB 에 있는 코스 중에서만** 2~3개를 골라 이유·예상 시간·출입 주의·달리기 팁과 함께 답합니다. 대화는 서버에 저장하지 않습니다.

**사용량 제한** (로그인이 아직 없어 기기 번호로 셉니다 — 구글 로그인은 나중에)

| 헤더 | 필수 | 설명 |
|---|---|---|
| `X-Device-Id` | 필수 | 기기에서 처음 한 번 만든 무작위 번호(8~64자, 영문·숫자·`-`, 예: UUID). 기기 저장소에 두고 계속 씁니다. 없거나 모양이 틀리면 `400`. |
| `X-Gemini-Key` | 선택 | 사용자 본인의 Gemini 키. 있으면 이 요청만 이 키로 AI 를 부르고 무료 횟수를 쓰지 않습니다. 서버는 키를 저장하지도, 로그·응답에 남기지도 않습니다. 화면은 키를 그 기기에만 저장합니다. |

- **무료 3번**: 기기마다 서버의 키로 AI 답(`mode: ai`)을 받은 횟수를 셉니다(DB `chat_usage` 표, 규칙 답은 세지 않음). 3번을 다 쓴 기기가 본인 키 없이 보내면 `402` `{ "detail": "무료 3번을 다 썼어요. 본인 Gemini 키를 넣으면 계속 쓸 수 있어요." }`.
- **분당 제한**: 기기마다 1분에 5번까지(본인 키를 써도 같음). 넘으면 `429` `{ "detail": "잠깐만요! 1분에 5번까지 물어볼 수 있어요. 잠시 후 다시 보내 주세요." }`.
- 서버에 AI 키가 없으면(`/status` 의 `ai: "rule"`) 본인 키 없는 질문은 모두 규칙 답이고, 무료 횟수를 세지도 `402` 를 내지도 않습니다.
- 기기 번호는 기기 저장소를 지우면 새로 생겨 무료 3번이 다시 생깁니다(로그인 전까지의 한계).

요청:

```json
{
  "message": "오늘 비 오는데 짧게 뛸 곳",
  "history": [
    { "role": "user", "text": "제주시 근처 코스 알려 줘" },
    { "role": "bot", "text": "새별오름 둘레 코스를 추천해요 ..." }
  ],
  "lat": 33.4996,
  "lng": 126.5312
}
```

- `message` 필수(1~300자). `history` 는 앞선 대화(오래된 것부터), `role` 은 `user` · `bot`. 화면은 최근 6개까지만 보내고, 더 오면 서버가 최근 6개만 씁니다(한 개 600자까지).
- `lat`·`lng` 는 선택(내 위치). 주면 "가까운" 코스를 고를 때 씁니다. 저장하지 않습니다.

응답:

```json
{
  "mode": "ai",
  "answer": "비 오는 날엔 오르막이 적고 짧은 코스가 좋아요. ...",
  "conditions": { "band": "0-3", "difficulty": "쉬움", "area": "제주시", "max_minutes": 30, "keyword": "" },
  "courses": [ { ...CourseSummary..., "reason": "오르막이 20m 뿐이라 젖은 길에서도 편해요" } ],
  "usage": { "free_total": 3, "free_left": 2, "own_key": false },
  "notice": ""
}
```

- `mode`: `ai`(Gemini 가 고르고 설명) 또는 `rule`(키가 없거나 AI 오류·시간 초과 — 규칙으로 고른 대체 답). 화면은 `rule` 일 때 "간단 추천" 표시를 붙입니다.
- `conditions`: 질문에서 읽어 낸 조건. 모르는 칸은 `""`(글) 또는 `null`(숫자). `band` 는 `/courses` 의 거리 칩과 같고, `area` 는 `제주시` · `서귀포시` · `동부` · `서부` 중 하나, `keyword` 는 오름 이름 일부.
- `courses`: 추천 코스 0~3개. 모양은 `CourseSummary` 에 `reason`(고른 이유 한 문장)이 더해진 것. **출입 금지 코스는 나오지 않고**, AI 가 후보에 없는 id 를 말하면 버립니다(지어낸 코스 없음).
- 조건에 맞는 코스가 없으면 조건을 하나씩 풀어 다시 찾고, 그래도 없으면 `courses` 가 `[]` 이고 `answer` 에 조건을 바꿔 보라고 적습니다.
- `usage`: 이 질문을 처리한 뒤의 남은 무료 횟수(`free_left`)와 이번에 본인 키를 썼는지(`own_key`).
- `notice`: 화면에 따로 알릴 글. 본인 키로 AI 를 부르지 못했으면(키가 틀림 등) `"입력한 키로 AI 를 부르지 못해 간단 추천으로 답했어요. 키가 맞는지 확인해 주세요."` 이고 답은 규칙 답(키가 틀렸거나 AI 가 붐빔). 본인 키가 키 모양(10~200자, 영문·숫자·`_-.`)이 아니면 `400`. 없으면 `""`.
- AI 는 한 번 묻는 데 12초까지 기다리고, 주 모델이 붐비면 가벼운 모델로 한 번 더 묻습니다(조건 읽기 · 고르기 두 번).

### GET /chat/usage

헤더 `X-Device-Id`(필수, `POST /chat` 과 같음). 질문 칸 위에 "무료 N번 남음"을 보여 줄 때 씁니다.

```json
{ "free_total": 3, "free_left": 2, "ai": "ai" }
```

- `ai`: 서버에 AI 키가 있으면 `ai`, 없으면 `rule`(이때 화면은 남은 횟수를 보여 주지 않음).

### GET /weather

코스 출발점(또는 아무 곳)의 지금 날씨와 앞으로 6시간. 날씨는 [Open-Meteo](https://open-meteo.com)(무료, 키 없음)에서 서버가 받아 옵니다.
화면은 이 주소만 부릅니다(Open-Meteo 를 직접 부르지 않음). 가까운 곳(약 5km 안)은 10분 동안 같은 답을 돌려줍니다.

| 쿼리 | 설명 |
|---|---|
| `lat`, `lng` | 위치 (필수). 제주도 밖이면 `422` |

```json
{
  "now": { "time": "2026-12-03T15:00", "label": "구름 조금", "icon": "cloud", "temp": 12.3, "feels": 9.8, "wind_ms": 6.2, "gust_ms": 11.0, "rain_prob": 10 },
  "hours": [
    { "time": "2026-12-03T16:00", "label": "흐림", "icon": "cloud", "temp": 11.9, "wind_ms": 6.8, "rain_prob": 20 }
  ],
  "level": "caution",
  "advice": "바람이 조금 강해요(초속 6m, 돌풍 11m). 오름 꼭대기는 더 세니 바람막이를 챙기세요.",
  "sun": { "sunrise": "2026-12-03T07:22", "sunset": "2026-12-03T17:24" },
  "source": "날씨 © Open-Meteo (CC BY 4.0)"
}
```

- `icon`: `sun` · `cloud` · `rain` · `snow` · `fog` · `storm`
- `feels`: 체감 온도(°C). `wind_ms`·`gust_ms`: 바람·돌풍(m/s). `rain_prob`: 그 시각 강수 확률(%), 모르면 `null`
- `hours`: 지금 다음 시각부터 6개(1시간 간격)
- `level`: 달리기 — `good`(좋음) · `caution`(조심) · `bad`(오늘은 쉬기 권함). `advice` 는 그 까닭 한 줄
- `sun`: 오늘(제주 시각) 해 뜨는·지는 시각. 모르면 `null`. 화면은 이 시각과 내 예상 시간으로 "몇 시 전에 출발하세요"를 계산합니다
- 날씨 서비스가 응답하지 않으면 `503`

### GET /courses/today

첫 화면의 "오늘 달리기 좋은 코스" 카드. 기준 위치의 날씨(`GET /weather` 와 같은 판단)를 보고 코스를 3개까지 고릅니다.
고르는 규칙은 서버(`services/today.py`)에 있습니다.

| 쿼리 | 설명 |
|---|---|
| `lat`, `lng` | 기준 위치 (선택). 없거나 제주도 밖이면 제주시청 |

- 날씨가 `good` 이면 오름 잇기(`link`) 코스 중 기준 위치에서 가까운 것
- `caution` · `bad`(비·강풍·추위 등)이면 5km 이하·쉬움 둘레 코스 중 가까운 것 (모자라면 짧은 순으로 채움)
- 출입 금지 코스는 넣지 않습니다

```json
{
  "level": "caution",
  "reason": "바람이 강해 짧고 완만한 코스를 골랐어요.",
  "now": { "time": "2026-12-03T15:00", "label": "구름 조금", "icon": "cloud", "temp": 12.3, "feels": 9.8, "wind_ms": 6.2, "gust_ms": 11.0, "rain_prob": 10 },
  "items": [ { "id": 2, "name": "새별오름 둘레 코스", "...": "CourseSummary 와 같은 모양" } ],
  "source": "날씨 © Open-Meteo (CC BY 4.0)"
}
```

- 날씨 서비스가 응답하지 않으면 `503` — 화면은 카드를 숨깁니다

### GET /nearby

코스 출발점(또는 아무 곳) 근처의 주차장 · 화장실 · 버스 정류장. 자료는 OpenStreetMap 에서 제주 전체를 한 번 받아 둔
`api/data/jeju_facilities.json` 입니다(`api/make_facilities.py`). 요청 때마다 외부 서버를 부르지 않아 빠르고, 외부 서버가 꺼져도 답합니다.
화면은 이 주소만 부릅니다(OpenStreetMap 을 직접 부르지 않음). **화면에 출처 `source` 를 꼭 보여 줍니다.**

| 쿼리 | 설명 |
|---|---|
| `lat`, `lng` | 위치 (필수). 제주도 밖이면 `422` |

```json
{
  "items": [
    { "kind": "parking", "name": "새별오름 주차장", "lat": 33.3660, "lng": 126.3571, "distance_m": 85 },
    { "kind": "toilet", "name": "화장실", "lat": 33.3662, "lng": 126.3575, "distance_m": 120 },
    { "kind": "bus_stop", "name": "새별오름", "lat": 33.3671, "lng": 126.3602, "distance_m": 430 }
  ],
  "radius_m": 1000,
  "source": "© OpenStreetMap 기여자 (ODbL)"
}
```

- `kind`: `parking`(주차장) · `toilet`(화장실) · `bus_stop`(버스 정류장). 종류마다 가까운 3곳까지, 전체를 가까운 순으로
- `name`: 이름이 없으면 종류 이름(`주차장` · `화장실` · `버스 정류장`). 버스 정류장은 같은 이름(길 건너 반대편)을 하나로 묶음
- `distance_m`: 출발점에서 곧은 거리(m, 정수). 걷는 길 거리가 아닙니다
- 1km 안에 없으면 `items` 는 빈 목록. 개인·손님 전용(`access=private/no/customers`)은 뺍니다
- OSM 은 사람이 올린 자료라 빠지거나 틀릴 수 있습니다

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
{ "id": "사용자 UUID", "email": "user@example.com", "is_admin": false, "suspended": false }
```

- `is_admin`: 관리자면 `true`. 화면은 이 값으로 관리자 메뉴를 보일지만 정합니다(막는 일은 서버가 합니다).
- `suspended`: 이용 정지된 계정이면 `true`. 정지된 계정은 후기 쓰기·고치기(`PUT /courses/{id}/reviews/mine`)가 `403` 입니다. 보기 · 내 후기 지우기는 그대로 됩니다.

### 찜

- `GET /me/favorites` → `[ Spot, ... ]` (최근에 찜한 순)
- `POST /me/favorites` 요청 `{ "spot_id": 12 }` → `201` `{ "spot_id": 12 }` (이미 찜했어도 201, 없는 관광지면 404)
- `DELETE /me/favorites/12` → `204` (본문 없음)

### 저장한 일정

- `GET /me/trips` → `[ { "id": 3, "title": "부모님과 제주", "itinerary": [ ... ], "created_at": "2026-12-01T03:00:00+00:00" } ]`
- `POST /me/trips` 요청 `{ "title": "부모님과 제주", "itinerary": [ ... ] }` → `201` 저장된 일정
- `DELETE /me/trips/3` → `204` (내 일정이 아니면 404)

## 관리자 주소

서버 환경변수 `ADMIN_EMAILS`(쉼표로 구분, 대소문자 무시)에 적힌 이메일로 로그인한 사람만 쓸 수 있습니다. 토큰이 없으면 `401`, 로그인은 했지만 관리자가 아니면 `403` `{ "detail": "관리자만 쓸 수 있어요." }` 입니다.
지우는 주소는 없습니다 — 사용자는 **정지**하고 오름은 **숨깁니다**(둘 다 되돌릴 수 있음). 오름을 지우면 그 오름을 중심으로 한 코스와 도장 기록이 어긋나기 때문입니다.
DB 는 `supabase/migrations/009_admin.sql` 이 필요합니다(오름 `hidden` 칸, 사용자 `profiles` 표).

목록은 모두 **커서로 나눠 받습니다**: 처음에는 `cursor` 없이 부르고, 다음부터는 앞 응답의 `next_cursor` 를 그대로 `cursor` 에 넣습니다(화면은 뜻을 풀지 않음). `next_cursor` 가 `null` 이면 끝입니다. `size` 는 1~50(기본 20), 엉뚱한 `cursor` 는 `422`.

### 사용자

- `GET /admin/users?q=&size=20&cursor=` → 가입한 순(먼저 가입한 사람부터). `q` 는 이메일 일부(50자까지).

```json
{
  "items": [
    { "id": "사용자 UUID", "email": "user@example.com", "suspended": false, "created_at": "2026-12-01T03:00:00+00:00", "review_count": 2 }
  ],
  "next_cursor": null
}
```

- 사용자 목록은 구글로 로그인한 사람마다 DB 가 `profiles` 에 한 줄씩 자동으로 적은 것입니다.
- `PATCH /admin/users/{id}` 요청 `{ "suspended": true }` → 고친 뒤의 사용자 한 명(위 모양). 없는 사용자면 `404`, 자기 자신을 정지하려 하면 `400` `{ "detail": "자기 자신은 정지할 수 없어요." }`.

### 오름

- `GET /admin/oreums?q=&hidden=&size=20&cursor=` → 번호(`id`) 순. 숨긴 오름도 함께 옵니다. `q` 는 이름 일부(30자까지), `hidden=true` 면 숨긴 곳만, `hidden=false` 면 보이는 곳만.

```json
{ "items": [ AdminOreum, ... ], "next_cursor": 20 }
```

- `AdminOreum` 은 `Oreum` 에 `hidden`(숨김 여부)과 `source`(`osm` · `admin` — 어디서 온 자료인지)가 더해진 모양입니다.
- `POST /admin/oreums` → `201` AdminOreum. 필수는 `name`(1~40자), `lat`·`lng`(제주 안: 위도 33.1~33.6, 경도 126.1~127.0). 선택은 `name_en`(60자까지), `ele`(0~2000m), `kind`(`peak` · `volcano` · `hill`, 기본 `peak`), `image_url`·`image_source_url`(`https://` 로 시작), `image_credit`(200자까지, 저작자 · 라이선스). 관리자가 넣은 오름은 `source` 가 `admin`, `osm_id` 가 `admin/숫자` 입니다.
- `PATCH /admin/oreums/{id}` → 고친 뒤의 AdminOreum. **보낸 칸만** 고칩니다(받는 규칙은 추가와 같음). 숨기려면 `{ "hidden": true }`, 다시 보이려면 `{ "hidden": false }`. 선택 칸은 `null` 로 보내면 지워집니다. 없는 번호면 `404`, 보낸 칸이 없으면 `400`.
- 규칙에 맞지 않으면 `422` 이고, `detail` 은 화면에 그대로 보여 줄 수 있는 한국어 한 줄입니다(예: `"이름을 적어 주세요."`, `"제주 안의 위치가 아니에요. 위도 33.1~33.6, 경도 126.1~127.0 사이로 적어 주세요."`).
