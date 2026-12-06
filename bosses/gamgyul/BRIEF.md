# 네 번째 칸 · 특산물을 지켜라 — 감귤

> 새 세션에 붙여 넣을 말: **"my-jeju2 브랜치의 bosses/gamgyul/BRIEF.md 대로 「특산물을 지켜라」를 만들어 줘. 작업 브랜치는 my-jeju2-gamgyul."**

## 한 줄
제주 특산물 **감귤**을 지키는 게임. 다른 세 칸(달리기 런·바닷속 액션·오름 오르기)과는 **다른 방식**으로 만듭니다.
끝에서 **검게 물든 감귤**을 찾아 원래 빛깔로 되돌립니다.

## 정해진 것
- 보스 고르기 네 번째 칸: 제목 「특산물을 지켜라」, 그 밑 「특산물」(다른 칸처럼 방식 글자는 없음)
- 칸 그림: 검게 물든 "?" 감귤 `public/img/boss-gamgyul.png`, 깬 뒤 그림 `public/img/boss-gamgyul-clear.png`
- 깬 기록: `recordClear(localStorage, 'gamgyul')` → 칸에 「클리어」 띠와 되돌아온 감귤 그림(`data-boss="gamgyul"`)
- 감귤 모델: `src/title/treasures.js` 의 `jejuTangerine()` (`blacken(1)` 이면 검게)
- 다른 칸처럼: 시작 카드 → 게임 → 끝 연출(감귤이 원래대로) → 「감귤을 찾았다!」 카드(다음 기억 찾으러 가기 → / 다시 하기), 실패 카드
- 오른쪽 위 멈춤·홈 버튼(`createCornerButtons`), 카드의 홈 버튼

## 아직 정할 것
- 게임 방식(다른 세 칸과 겹치지 않게), 조작, 적·위험, 길이, 체력
- 그래픽(에셋을 올릴 폴더: `public/models/gamgyul/`)
