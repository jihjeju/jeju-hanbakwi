# 다섯째 칸 · 제주도를 지켜라 — 한라산(마지막 칸)

> 새 세션에 붙여 넣을 말: **"my-jeju2 브랜치의 bosses/hallasan/BRIEF.md 를 읽고 「제주도를 지켜라」를 만들어 줘. 작업 브랜치는 my-jeju2-hallasan."**

## 정해진 것
- 보스 고르기 **두 번째 쪽**에 혼자 있는 칸. 앞의 네 칸(용암을 피해라 · 바다 생물을 넘어서 · 오름을 오르다 · 감귤을 지켜라)을 **다 깨면** 오른쪽에 **빨간 세모 화살표**가 생기고, 누르거나 화면을 왼쪽으로 밀면(→ 키도) 넘어감. 돌아올 땐 왼쪽 화살표 · 오른쪽으로 밀기 · ← 키.
- 칸 모양: 다른 칸보다 조금 크고, 안은 **진한 보라**. 제목 「제주도를 지켜라」, 그 밑 「한라산」.
- 칸 그림: 검게 물든 "?" 한라산 `public/img/boss-hallasan.png`, 깬 뒤 `public/img/boss-hallasan-clear.png`(웃는 한라산).
- 깬 기록: `recordClear(localStorage, 'hallasan')` → 칸에 「클리어」 띠와 되돌아온 한라산 그림(보스 고르기가 알아서 바꿈).
- 열림 판정: `allCleared(localStorage)`(`src/shared/logic/clears.js`, 앞의 네 칸 `FIRST_FOUR`). 시험용 주소: 첫 화면 `index.html?unlock=1#select` 이면 깬 기록 없이도 화살표가 보임.
- 한라산 모델: `src/title/hallasan.js` 의 `createHallasan({ anger })`(0 순한 얼굴 ~ 1 화난 얼굴·용암).

## 정해진 것(스테이지)
- **두 페이즈**로 이루어짐.
- 배경: 주황 하늘(Kenney Skyboxes `public/models/hallasan/skybox-morning.png` 를 주황빛으로 다시 칠함, `sky.js`), 한라산이 검은 연기를 쉬지 않고 뿜어 올림(`smoke.js`), 몇 초마다 용암 분출.
- **1페이즈**: 귤봇이 하늘에서 한라산 안(분화구 속)으로 들어가려 함. 지금은 장면만(귤봇이 하늘에서 분화구를 바라봄).

## 아직 안 정한 것
- 1페이즈를 어떻게 하는지(조작·피할 것·목표), 2페이즈 내용.

## 지켜 주세요
- 끝나면 `../../index.html#select` 로 돌아가는 버튼(두 번째 쪽에서 왔으면 두 번째 쪽으로 돌아감).
- 규칙은 `logic.js` 순수 함수 → `tests/hallasan.test.js`.
