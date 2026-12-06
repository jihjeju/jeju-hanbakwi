# AI 코딩 도구에게 주는 규칙 (제주를 찾아서)

## 세션 나누기
- 보스 한 마리를 세션 하나가 맡습니다. **자기 보스 폴더(`bosses/<보스>/`)만 고칩니다.**
- 시작하면 먼저 `bosses/<보스>/BRIEF.md` 를 읽습니다.
- 작업 브랜치: `my-jeju2-<보스>` (예: `my-jeju2-harubang`) 에서 하고, 다 되면 `my-jeju2` 로 합칩니다.
- `src/shared/` 를 고쳐야 하면 다른 보스도 같이 쓰는 코드이므로 **기존 함수의 이름·인자를 바꾸지 말고 새 함수를 더합니다.**
  고친 내용은 커밋 메시지에 `shared:` 로 시작해 적습니다.

## 그래픽
- 재질은 `src/shared/engine/materials.js` 의 `toy()` 를 씁니다(반짝이는 장난감 재질). 큰 바닥은 `toy(색, { matte: true })`.
- 하늘·빛은 `stage.js` 의 `MOODS` 에서 고르거나 더합니다.
- 다른 게임(아스트로봇 등)의 캐릭터·음악·맵을 따라 만들지 않습니다. 느낌만 참고하고 캐릭터는 제주 소재로.

## 코드
- 게임 규칙(판정, 체력, 패턴 순서)은 `src/shared/logic/` 처럼 화면 없는 순수 함수로 빼서 `tests/` 에 테스트합니다.
- 보스 페이지는 `createStage()`(화면·루프) + `createHud()`(하트·체력바·카드)를 써서 첫 화면과 같은 모양을 유지합니다.
- 끝나면 `../../index.html?select` 로 돌아가는 버튼을 둡니다.
- 커밋 전: `npm test`, `npm run build` 통과 + 브라우저에서 직접 한 판 해 보기.

## 에셋
- 외부 모델은 `public/models/` 에 GLB 로 두고 `CREDITS.md` 에 제목·작가·주소·라이선스를 적습니다.
- 라이선스가 CC-BY(출처 표기)나 CC0 인 것만 씁니다. NC·ND·"Standard" 라이선스는 쓰기 전에 확인합니다.
- 모델 하나는 5MB 이하로(필요하면 `npx @gltf-transform/cli optimize` 로 줄이기).
