# 감귤을 지켜라 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 귤봇이 제주 숲길을 등 뒤 3D 화면으로 달리며 90° 꺾임을 틀고, 3칸 길에서 흑돼지를 피해 감귤을 모으는 러너.

**Architecture:** 규칙은 `bosses/gamgyul/logic.js` 순수 함수(코스 = 직선 구간 목록 + 구간 끝 90° 꺾임), 장면은 `forest.js`, 흐름·입력·카메라는 `main.js`. 기존 보스 페이지 패턴(createStage/createHud/createCornerButtons/createHero) 그대로.

**Tech Stack:** three.js, Vite, Vitest, Playwright(swiftshader) 확인.

**Spec:** `bosses/gamgyul/BRIEF.md`

## Global Constraints
- 자기 폴더(`bosses/gamgyul/`)와 `tests/gamgyul.test.js` 만 고침. `src/shared` 는 더하기만(`shared:` 커밋).
- 재질 `toy()`, 홈 버튼 `../../index.html#select`, `recordClear(localStorage, 'gamgyul')`.
- 체력 10, 게이지 바. 무적 1.5초. 한 판 약 90초. 코스 씨앗 고정, `?at=` 시험 주소.
- 커밋 전 `npm test`, `npm run build`, 브라우저 확인.

## Review Focus
- 꺾임 직전 3칸 길에서 누른 A/D 는 칸 이동이 아니라 꺾기로만 쓰임 → 테스트: 창 안 입력은 lane 불변.
- 꺾임 창 안에서 잘못 눌렀다가 맞게 다시 누르면 마지막 입력으로 판정 → 테스트.
- 코스가 자기 자신과 겹치지 않음(방향은 서·북·동만) → 테스트: 모든 구간 방향 ≠ 남.
- 한 줄에 흑돼지가 3칸 모두 막지 않음, 꺾임 근처엔 흑돼지 없음 → 테스트.
- 무적 중 흑돼지는 체력 안 깎임, 꺾임 실패는 무적과 상관없이 -1 → 테스트.

---

### Task 1: 규칙 `logic.js`
**Files:** Create `bosses/gamgyul/logic.js`, `tests/gamgyul.test.js`
**Produces:** `MAX_HP=10, LANE_W=2, TURN_WINDOW=9, INV_TIME=1.5`, `makeCourse({seed}) → {segs:[{h,len,lanes,x,z,start,turn}], total, items:[{seg,s,lane}], pigs:[{seg,s,lane,v}], mid}`, `newRunner(course)`, `stepRun(s, input:{dir:-1|0|1}, dt, course) → events[]` (`coin, lane, turn, wrongTurn, missTurn, hit, mid, dead, finish`), `posAt(course, d, laneX) → {x,z,h}`, `speedAt(d, total)`.
- [ ] 테스트: 방향 ≠ 남, 구간 수/길이(약 90초), 전반 lanes=1·후반 3, 창 안 맞게 틀기→`turn`·체력 그대로, 안 틀기→`missTurn` -1, 반대→`wrongTurn` -1, 마지막 입력 판정, 창 밖 칸 이동(-1..1 고정, 1칸 길에선 무시), 감귤 줍기, 흑돼지 -1·무적, 0이면 `dead`, 끝 `finish`, 자동 조종 완주(체력 10).
- [ ] 구현 → 통과 → 커밋.

### Task 2: 장면 `forest.js`
**Files:** Create `bosses/gamgyul/forest.js`
**Consumes:** Task 1 course. **Produces:** `buildForest(scene, course) → { update(dt,t,s,camPos), take(i), hitPig(i), reset(), revealTangerine(), restored }`.
- [ ] 길(구간 상자 + 꺾임 네모), 풀밭, 나무·귤나무·돌담(InstancedMesh), 화살표 표지판, 감귤, 흑돼지(상자 조립), 멀리 한라산(코드), 끝 검은 감귤.

### Task 3: 화면 `main.js` · `style.css` · `index.html`
- [ ] 흐름(시작 카드→달리기⇄멈춤→끝 연출→카드/실패 카드), 입력(A/D·←/→·스와이프), 체력 게이지, 감귤 수·진행 막대, 카메라(등 뒤, 꺾일 때 부드럽게 회전), 연출.
- [ ] 브라우저 확인(시작·꺾임·3칸·흑돼지·끝), 커밋·my-jeju2 합치기·배포·미리보기.
