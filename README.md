# 제주를 찾아서

제주를 배경으로 한 3D 보스전 게임입니다. 보스는 5마리이고, **보스마다 게임 방식이 다릅니다.**
브라우저에서 바로 돌아가며(Three.js + Vite), 키보드·게임패드·터치를 모두 지원합니다.

| | 보스 | 무대 | 게임 방식 | 폴더 |
|---|---|---|---|---|
| 1 | 용암을 피해라 | 만장굴 | **횡스크롤 액션 런** — 뒤쫓는 용암을 피해 달려 검게 물든 돌하르방 찾기 | `bosses/harubang/` |
| 2 | 바다 생물을 넘어서 | 협재 해수욕장 | **사이드 스크롤 액션** — 바다 생물을 넘어 검게 물든 테왁 찾기 | `bosses/tewak/` |
| 3 | 오름을 오르다 | 성산일출봉 | **정밀 플랫포머** — 한 발씩 정확히 뛰어 올라 검게 물든 동백꽃 찾기 | `bosses/dongbaek/` |
| 4 | 감귤을 지켜라 | 특산물 | **3D 숲길 달리기** — 90° 꺾이는 길을 틀고 흑돼지를 피해 검게 물든 감귤 찾기 | `bosses/gamgyul/` |
| 5 | 제주도를 지켜라 | 한라산 | **준비 중** — 앞의 네 칸을 다 깨면 보스 고르기 두 번째 쪽(빨간 화살표)에 열리는 마지막 칸 | `bosses/hallasan/` |

## 실행

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 로직 테스트
npm run build    # dist/ 에 배포용 파일
npm run build:preview  # dist-preview/ 에 claude.ai 미리보기용 파일(귤봇 모델을 스크립트 안에 담음)
```

## 안드로이드 앱으로 켜기 (Android Studio)

`android/` 폴더는 Capacitor 로 이 웹 게임을 감싼 안드로이드 앱 프로젝트입니다. 필요한 것: Node 22 이상, Android Studio.

```bash
npm install
npm run android        # 게임을 빌드해 android/ 에 복사하고 Android Studio 를 엶
```

Android Studio 가 열리면 Gradle 동기화가 끝날 때까지 기다린 뒤, 위쪽에서 휴대폰(USB 디버깅)이나 에뮬레이터를 고르고 ▶ Run 을 누릅니다.
`npm run android` 가 Android Studio 를 못 찾으면 `npm run android:sync` 를 한 뒤 Android Studio 에서 `android` 폴더를 직접 엽니다.
게임을 고친 뒤에는 `npm run android:sync` 를 다시 하고 ▶ Run 을 누르면 됩니다.

## 폴더

| 폴더 | 내용 |
|---|---|
| `index.html`, `src/title/` | 첫 화면(「제주를 찾아서」 + GAME START) → 보스 고르기 |
| `src/shared/engine/` | 공통 엔진: 화면·하늘·빛(`world.js`), 재질(`materials.js`), 효과(`particles.js`), 소리(`audio.js`), 입력(`input.js`) |
| `src/shared/logic/` | 화면 없는 규칙: 충돌(`geom.js`), 체력(`combat.js`), 패턴 고르기(`scheduler.js`), 화면 흐름(`flow.js`) |
| `src/shared/stage.js`, `hud.js`, `style.css` | 보스 페이지 뼈대, 하트·보스 체력바·안내 카드, 공통 스타일 |
| `src/shared/hero.js` | 주인공 귤봇(감귤 잎 안테나, 테왁 배낭). Kenney 캐릭터 모델에 로봇 피부를 입히고 애니메이션(idle·run·jump·crouch, `play('punch')` 등)을 씀. 보스 페이지에서 같이 씀 |
| `src/shared/lava.js` | 흐르는 용암 바다·빛나는 용암 재질(첫 화면) |
| `bosses/<보스>/` | 보스 한 마리 = 페이지 한 장. 각자 `BRIEF.md` 에 만들 내용 |
| `public/models/` | Sketchfab 등에서 받은 GLB 모델(출처는 `CREDITS.md`) |
| `tests/` | Vitest 테스트 |
| `scripts/make-preview.py` | claude.ai 미리보기용 복사본 만들기(미리보기엔 .glb 를 못 올려서 모델을 스크립트에 담음) |

## 그래픽 방향

아스트로봇풍 "반짝이는 장난감 세상": 매끈한 플라스틱 재질(`toy()`), 주변 반사, 빛 번짐, 부드러운 그림자,
Summer Afternoon 같은 따뜻한 오후 햇살. 캐릭터와 보스는 모두 제주를 소재로 한 오리지널입니다.

## 배포

`.github/workflows/pages.yml` 이 `my-jeju2` 브랜치에 푸시될 때마다 빌드해서 GitHub Pages 에 올립니다.
처음 한 번은 저장소 **Settings → Pages → Source 를 "GitHub Actions"** 로 바꿔야 합니다.
Settings → Environments → `github-pages` 에서 배포 허용 브랜치에 `my-jeju2` 를 추가해야 할 수도 있습니다.
