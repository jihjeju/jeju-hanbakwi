# 세 번째 칸 · 오름을 오르다 — 정밀 플랫포머

> 새 세션에 붙여 넣을 말: **"my-jeju2 브랜치의 bosses/dongbaek/BRIEF.md 대로 「오름을 오르다」를 만들어 줘. 작업 브랜치는 my-jeju2-dongbaek."**

## 한 줄
성산일출봉을 한 발 한 발 정확하게 뛰어 올라, 꼭대기에서 **검게 물든 동백꽃**을 찾아 원래 빛깔로 되돌리는 정밀 플랫포머.

## 정해진 것
- 보스 고르기 세 번째 칸: 제목 「오름을 오르다」, 무대 「성산일출봉」, 방식 「정밀 플랫포머」
- 칸 그림: 검게 물든 "?" 동백꽃 `public/img/boss-dongbaek.png`, 깬 뒤 그림 `public/img/boss-dongbaek-clear.png`
- 깬 기록: `recordClear(localStorage, 'dongbaek')` → 칸에 「클리어」 띠와 되돌아온 동백꽃 그림(`data-boss="dongbaek"`)
- 다른 칸처럼: 시작 카드 → 게임 → 끝 연출(동백꽃이 원래대로) → 「동백꽃을 찾았다!」 카드(다음 기억 찾으러 가기 → / 다시 하기), 실패 카드
- 오른쪽 위 멈춤·홈 버튼(`createCornerButtons`), 카드의 홈 버튼

## 아직 정할 것
- 조작(점프 높이·벽 점프·대시 등), 장애물·함정, 길이, 체력, 중간 지점
- 그래픽(에셋을 올릴 폴더: `public/models/dongbaek/`)
