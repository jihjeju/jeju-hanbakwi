# 제주오름 — 앱 (Flutter)

오름 둘레를 달리는 제주 러닝 코스를 찾는 앱입니다. 웹(`web/`)의 화면을 그대로 옮겼고, 같은 서버(`api/`)를 씁니다.
(선생님 샘플 앱 "제주 한 바퀴"의 뼈대 — 설정·API 클라이언트·테마·상태 화면·컨트롤러 구조 — 위에 만들었습니다)

## 실행 방법

```bash
flutter pub get
cp env.example.json env.json        # Windows PowerShell 은 copy 를 쓰세요
flutter run --dart-define-from-file=env.json                 # 안드로이드 에뮬레이터
flutter run -d chrome --dart-define-from-file=env.json       # 크롬
```

## 설정 값 (`env.json`)

- `API_URL`: 서버(FastAPI) 주소. 안드로이드 에뮬레이터는 `http://10.0.2.2:8000`, 크롬은 `http://localhost:8000`(10.0.2.2 를 적어 둬도 크롬에서는 localhost 로 바꿔 씀),
  배포 서버를 쓰려면 `https://jeju-oreum-api-blue.vercel.app`. 로그인이 없는 서비스라 키는 넣지 않습니다.

## 화면 (웹과 같은 내용)

| 화면 | 내용 |
|---|---|
| 켤 때 | 흰 바탕 가운데 초록 산 로고 (안드로이드 첫 화면 — `android/app/src/main/res/drawable/ic_splash_logo.xml`, `values-v31/styles.xml`) |
| 처음 켤 때 (한 번) | 인사 화면: Google 로 계속하기(준비 중) · 비회원으로 시작 → 내 정보(몸무게·페이스·수준·좋아하는 거리·성별/나이 선택, 건너뛸 수 있음) — `screens/welcome_screen.dart`, 계산 `lib/profile.dart` |
| 오른쪽 위 동그란 프로필 | 내 정보 보기·고치기(`screens/profile_screen.dart`). 예상 시간·칼로리를 내 페이스·몸무게로, "내 맞춤 추천" 칩 |
| 코스 찾기 (첫 탭) | 검색 칸(초성만 맞아도 오름 5개 추천, 맞은 글자 주황색) · 거리 칩 · 난이도 · 정렬 · 지도(출발점 번호, 난이도 색) · 코스 목록 10개 + 더 보기. 지도 번호를 누르면 말풍선 + 그 코스의 길·오름 ▲ + 목록이 "고른 코스 + 가까운 10개"(원래 목록으로) 검색 칸 아래 "최근 검색" 5개(누르면 다시 검색, × 하나 지우기, 전체 삭제 — 휴대폰에 저장, `lib/search_history.dart`) |
| 지도 모양 | 목록·상세 지도 모두 그림 지도(파스텔 바탕 + 난이도 색 오름 모양 번호). 줄이기는 제주도가 한 번에 다 보이는 데까지만, 끌어도 제주도 밖으로 나가지 않음 (`widgets/course_map.dart` 의 `jejuMinZoom`·`jejuCameraConstraint`) 지도 출처는 오른쪽 아래 ⓘ 를 누르면 보임 |
| 코스 상세 | GPX 내보내기(공유창으로 .gpx — 가민·애플워치, `lib/gpx.dart`) · ♥ 즐겨찾기 · ✓ 완주 · 공유하기(휴대폰 공유창 — 카카오톡 등, share_plus), 코스 그림(그 코스의 실제 길 모양 + 오름 ▲·이름, 사진은 쓰지 않음), 숫자 6칸, 지도(경사도 색 · 1km 표지 · 진행 방향 화살표), 높이 그래프(누르거나 끌면 지도에 그 지점), 출발점 길 안내(카카오맵), 같은 오름의 다른 코스 |
| 내 코스 (둘째 탭) | ♥ 즐겨찾기 · ✓ 완주한 코스 묶음(서버 `/courses?ids=`). 표시는 이 휴대폰에만 저장(`lib/course_marks.dart`) |
| 기준 안내 (셋째 탭) | 코스 만드는 방법 · 숫자 계산 기준 · 달리기 전 주의 · 자료 출처 |

아직 없는 것: "내 위치" 버튼(웹에는 있음). 앱은 거리를 제주시청 기준으로만 잽니다.

## 검사 명령

```bash
flutter analyze   # 정적 분석
flutter test      # 단위·위젯 테스트
```

`package:flutter/material.dart` 위에 붙은 `// ignore: deprecated_member_use` 는 Flutter 3.47+ 의 사용 중단 알림을 끄는 줄입니다.
지도(flutter_map)가 아직 material.dart 를 쓰고, 예전 Flutter 를 쓰는 친구도 실행할 수 있게 그대로 둡니다.

## 폴더 안내 (`lib/`)

화면은 "그리기"만, 상태와 데이터 불러오기는 "컨트롤러"가, 계산은 순수 함수 파일이 맡습니다.

| 폴더·파일 | 하는 일 |
|---|---|
| `main.dart`, `app.dart`, `app_scope.dart` | 앱 시작점 · 기본 틀(테마, 첫 화면) · 화면 어디서든 api 를 꺼내 쓰는 통로 |
| `screens/` | `home_shell`(아래 탭 2개) · `courses_screen`(코스 찾기) · `course_detail_screen`(상세) · `about_screen`(기준 안내) |
| `controllers/` | `courses_controller`(조건·목록·더 보기·고른 코스) · `course_detail_controller`(코스·다른 코스·그래프에서 가리킨 거리) |
| `widgets/` | 코스 카드 · 목록 지도 · 상세 지도 · 높이 그래프 · 코스 모양 그림 · 말풍선 · 검색 칸 · 상태 화면 |
| `models/course.dart` | 서버 응답 모양(코스, 지나는 오름, 목록) — `docs/api.md` 와 같음 |
| `api/api_client.dart` | 서버와 통하는 **유일한 문** (`/courses`, `/courses/{id}`, `/oreums?has_course=true`) |
| `format.dart`, `route.dart`, `hangul.dart` | 순수 함수: 글자 만들기·선택지 / 길 계산(경사 구간·1km·화살표·코스 모양) / 한글 초성 검색 — 웹 `lib/*.ts` 와 같은 규칙·같은 결과 |
| `config.dart`, `brand.dart`, `theme.dart` | 설정 값 읽기 / 서비스 이름·문구 / 색·모서리(웹 globals.css 와 같은 값) |

## 이걸 바꾸려면 어디를 고치나

| 바꾸고 싶은 것 | 고칠 곳 |
|---|---|
| 서비스 이름, 인사말, 검색 칸 안내 | `lib/brand.dart` |
| 색, 모서리 | `lib/theme.dart` (`AppColors`, `AppRadius`) — 값은 이 한 곳에서만 |
| 한 번에 보여 줄 코스 수, 거리 칩, 정렬 | `lib/format.dart` (`listSize`, `bands`, `sorts`) |
| 그림 지도 바탕 색 · 줄일 수 있는 범위 | `lib/theme.dart` (`illustTileMatrix`) · `widgets/course_map.dart` (`jejuMinZoom`, `jejuCameraConstraint`) |
| 경사도 색 기준, 화살표 간격 | `lib/route.dart` (`gradeTone`, `arrowMarks`) |
| 새 API 메서드 | ① `docs/api.md` ② `lib/models/` ③ `lib/api/api_client.dart` ④ 컨트롤러 ⑤ `test/api_client_test.dart` |
