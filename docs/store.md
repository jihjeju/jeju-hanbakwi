# 앱 스토어 올리기 준비 (D6-3)

> 실제 출시 · 결제 · 본인 인증 · 약관 동의 · 심사 제출은 **사용자가 직접** 합니다. 이 문서는 그 전에 준비할 것을 모았습니다.
> 마지막 갱신: 2026-12-07

## 1. 기본 정보

| 항목 | 값 | 상태 |
|---|---|---|
| 앱 이름 | 제주오름 | ✅ (`AndroidManifest.xml` label, `brand.dart`) |
| 패키지 이름 | `com.goldmagnet.jeju_hanbakwi` (지금 값) | ⏳ **정해야 함** — 한 번 올리면 못 바꿉니다 |
| 버전 | 1.0.0 (빌드 번호 1) — `app/pubspec.yaml` 의 `version` | ✅ 올릴 때마다 `+숫자`를 1씩 올림 |
| 분류 | 건강/운동 (Health & Fitness) | 제안 |
| 콘텐츠 등급 | 전체 이용가 (폭력 · 광고 · 결제 없음, 사용자 후기 있음) | 설문은 사용자가 직접 |
| 가격 | 무료, 광고 없음, 앱 안 결제 없음 | 제안 |
| 개인정보처리방침 | 초안 [docs/privacy.md](privacy.md) | ⏳ 공개 주소가 필요 |
| 지원 이메일 | [ ] | ⏳ 비어 있음 |

## 2. 설명 글

**짧은 설명** (Play, 80자 이내 — 48자)

```
제주 오름 둘레를 달리는 러닝 코스 485개 · 오늘 날씨 추천 · 길 안내 · 아트런
```

**부제** (App Store, 30자 이내)

```
오름 둘레를 달리는 제주 러닝 코스
```

**자세한 설명** (Play 4000자 · App Store 4000자 이내)

```
제주오름은 제주의 오름 둘레를 한 바퀴 달리는 러닝 코스를 찾아 주는 앱입니다.
실제 걷는 길을 따라 출발점으로 돌아오는 코스만 모았어요.

■ 오늘 달리기 좋은 코스
오늘 제주 날씨(비 · 바람 · 기온)를 보고 달리기 좋은 코스를 골라 드려요. 비가 오면 짧고 완만한 코스로 바꿔 추천해요.

■ 코스 485개, 거리 · 난이도로 고르기
3km 가벼운 코스부터 10km 넘는 오름 잇기 코스까지. 거리 · 오르막 · 예상 시간 · 칼로리를 한눈에 보고 고를 수 있어요.
자연휴식년제로 출입이 막힌 오름은 미리 뺐어요.

■ 지도와 달리기 길 안내
코스 지도와 출입 안내를 보고, '달리기 시작'을 누르면 길을 따라 안내해요. 오름 안은 통신이 약하니 오프라인 저장도 해 두세요.

■ 제주 아트런
달린 길이 지도 위에 귤 · 돌하르방 · 조랑말 · 동백 같은 제주 그림이 되는 코스를 만들어 드려요.

■ 러닝 코스 코치
"초보인데 1시간 안쪽, 제주시 근처"처럼 말로 물어보면 코스를 골라 이유와 팁을 알려 줘요.

■ 내 코스와 오름 도장
즐겨찾기와 완주한 코스는 이 휴대폰에만 저장돼요. 로그인 없이도 쓸 수 있어요.

※ 코스는 지도 자료(OpenStreetMap)로 자동으로 만들었고, 대부분 아직 실제로 확인하지 않았어요. 현장 안내판을 꼭 따라 주세요.
※ 길 · 지도 © OpenStreetMap 기여자(ODbL) · 날씨 © Open-Meteo(CC BY 4.0)
```

**키워드** (App Store 100자 이내, 쉼표로 · Play 는 설명 글에 자연스럽게 들어 있으면 됨)

```
제주,오름,러닝,달리기,조깅,러닝코스,트레일러닝,제주여행,산책,걷기,아트런,GPS아트,등산,날씨
```

## 3. 그림 파일

| 파일 | 크기 | 쓰는 곳 | 만드는 법 |
|---|---|---|---|
| `docs/store/play_icon_512.png` | 512×512 | Play 앱 아이콘 | `powershell -File docs/store/make_icons.ps1` |
| `docs/store/ios_icon_1024.png` | 1024×1024 (투명 없음) | App Store 아이콘 | 같은 스크립트 |
| `app/android/app/src/main/res/mipmap-*/ic_launcher.png` | 48~192 | 휴대폰 홈 화면 아이콘 (Flutter 기본 아이콘 바꿈) | 같은 스크립트 |
| `docs/store/play_feature_1024x500.png` | 1024×500 | Play 그래픽 이미지 | `make_feature_graphic.ps1` |
| `docs/store/screenshots/play_0*.png` (5장) | 1080×1920 | Play 휴대폰 스크린샷 (2~8장) | `make_screenshots.ps1` |
| `docs/store/screenshots/ios67_0*.png` (5장) | 1290×2796 | App Store 6.7형 스크린샷 | 같은 스크립트 |

스크린샷 원본은 `docs/store/raw/` (에뮬레이터 1080×2400, 상태 표시줄 09:00 데모 모드). 원본은 세로가 가로의 2배를
넘어 Play 가 받지 않으므로, 줄여서 초록 바탕에 설명 한 줄과 함께 놓았습니다.

| 순서 | 화면 | 위 설명 |
|---|---|---|
| 1 | 홈 (오늘 날씨 추천) | 오늘 날씨에 맞춘 오름 코스 추천 |
| 2 | 코스 목록 | 거리 · 난이도로 고르는 코스 485개 |
| 3 | 코스 상세 | 코스 지도와 출입 안내를 한눈에 |
| 4 | 아트런 | 달린 길이 제주 그림이 되는 아트런 |
| 5 | 내 코스 | 즐겨찾기와 완주한 오름 모아 보기 |

- **코치 화면은 뺐습니다** — 화면에 본인 Gemini 키 일부(앞 4자 · 뒤 4자)가 보이기 때문입니다. 넣으려면 키를 지운 상태에서 다시 찍습니다.
- 다섯 장 모두 이메일 · 이름 · 키가 보이지 않는 것을 눈으로 확인했습니다. 로그인하지 않은 상태(비회원)로 찍었습니다.
- 스크린샷의 데이터는 로컬 개발 DB 입니다. 코스 수 · 화면 모양은 배포 서버와 같습니다.

## 4. 올리기 전 확인표

| 확인 | 상태 | 근거 |
|---|---|---|
| Flutter 기본 아이콘 바꿈 | ✅ | 에뮬레이터 앱 서랍에서 초록 산 아이콘 확인 |
| 앱 이름 바꿈 (`jeju_hanbakwi` → 제주오름) | ✅ | `android:label="제주오름"`, 앱 서랍 글자 확인 |
| 릴리스 빌드가 배포 서버를 부름 | ✅ (에뮬레이터) | 아래 5 방법으로 빌드 → 에뮬레이터에서 홈 · 추천이 배포 api 로 뜸(로컬 api 요청 0번). 실제 휴대폰은 ⏳ |
| 스크린샷에 개인정보 · 키 없음 | ✅ | 위 3. (코치 화면 제외) |
| 실제 휴대폰에서 실행 | ⏳ | 이번에 휴대폰을 연결하지 못함 — 에뮬레이터만 확인 |
| 릴리스 서명 키 | ⏳ | 아직 없음 — 아래 6 |
| 앱 안 회원 탈퇴 | ⏳ | 기능 없음 — 아래 7 |

## 5. 릴리스 빌드 (배포 서버로)

`app/env.json` 은 git 에 올리지 않는 파일이고, 지금은 개발용(`http://10.0.2.2:8000`)입니다. 릴리스용은 따로 만듭니다.

```powershell
# app/env.release.json (git 에 올리지 않음 — .gitignore 확인) 에 아래처럼 적습니다. 값은 app/env.example.json 참고
# { "API_URL": "https://jeju-oreum-api-blue.vercel.app", "SUPABASE_URL": "...", "SUPABASE_ANON_KEY": "...", "VWORLD_KEY": "..." }
cd app
flutter build appbundle --release --dart-define-from-file=env.release.json   # Play 에 올리는 .aab
flutter build apk --release --dart-define-from-file=env.release.json         # 휴대폰에 바로 깔아 보는 .apk
```

결과: `build/app/outputs/bundle/release/app-release.aab`, `build/app/outputs/flutter-apk/app-release.apk`

## 6. 서명 키 만들기 (사용자가 직접, 한 번만)

Play 는 "업로드 키"로 서명한 파일만 받습니다. **키 파일과 비밀번호를 잃어버리면 같은 앱을 고칠 수 없으니 따로 보관하고, git 에 절대 올리지 않습니다.**

```powershell
keytool -genkey -v -keystore $env:USERPROFILE\upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

그다음 `app/android/key.properties` (git 에 안 올라감)를 만듭니다.

```
storePassword=<직접 정한 비밀번호>
keyPassword=<직접 정한 비밀번호>
keyAlias=upload
storeFile=C:/Users/<사용자>/upload-keystore.jks
```

`app/android/app/build.gradle.kts` 는 이 파일이 있으면 업로드 키로, 없으면 디버그 키로 서명하도록 이미 바꿔 두었습니다.

## 7. 비어 있는 항목 (사용자가 정하거나 채울 것)

1. **패키지 이름** — 지금 `com.goldmagnet.jeju_hanbakwi`. 한 번 올리면 못 바꿉니다. 바꾸려면 `build.gradle.kts` 의 `applicationId` · `namespace` 와 `MainActivity.kt` 폴더를 함께 고칩니다.
2. **지원 이메일 · 운영자 이름** — 스토어 등록 정보와 [privacy.md](privacy.md) 의 `[ ]` 칸.
3. **개인정보처리방침 공개 주소** — privacy.md 를 웹 페이지(예: `https://jeju-oreum-web-six.vercel.app/privacy`)로 올려야 합니다. 아직 페이지가 없습니다.
4. **회원 탈퇴** — 구글 로그인이 있으므로 Play 는 "앱 안 + 웹"에서 계정 삭제를 요청할 수 있는 방법을 요구합니다. 지금은 이메일 요청만 적어 두었고 버튼은 없습니다. (DB 는 `auth.users` 를 지우면 후기 · profiles 가 함께 지워지도록 되어 있음)
5. **서명 키** — 위 6.
6. **개발자 계정** — Play: 한 번 25달러, 본인 인증. 개인 계정은 **테스터 12명이 14일 동안** 비공개 테스트를 해야 출시할 수 있습니다. App Store: 1년 99달러, Mac 과 Xcode 가 필요하고 지금 저장소에 `ios/` 폴더가 없습니다.
7. **데이터 보안 설문 (Play)** — privacy.md 의 표대로: 이메일(계정), 위치(대략 · 정확, 저장 안 함), 사용자 글(후기), 기기 ID(무작위). 판매 · 공유 없음, 전송 중 암호화(HTTPS).
8. **위치 포그라운드 서비스 신고 (Play)** — 매니페스트에 `FOREGROUND_SERVICE_LOCATION` 이 있어 Play Console 에서 "달리기 길 안내 중 화면이 꺼져도 위치 안내"라는 쓰임을 적고 짧은 영상을 내야 할 수 있습니다.
9. **심사용 안내** — 로그인 없이 대부분 쓸 수 있으므로 테스트 계정은 필요 없다고 적을 수 있습니다. 후기 쓰기만 구글 로그인이 필요합니다.
10. **릴리스용 로그인 값** — 지금 `app/env.json` 에 `SUPABASE_URL` · `SUPABASE_ANON_KEY` 가 없어 릴리스 빌드에서 구글 로그인(후기 쓰기)이 꺼진 채로 나옵니다. `env.release.json` 에 두 값(공개용 anon 키)을 채우고, `DEV_LOGIN_TOKEN` 은 넣지 않습니다.
11. **실제 휴대폰 확인** — 릴리스 apk 를 휴대폰에 깔아 홈 · 목록 · 상세 · 길 안내가 배포 서버로 동작하는지.
