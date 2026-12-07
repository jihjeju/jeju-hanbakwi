# 출처

## 3D 모델
배경·소품은 코드로 만든 로우폴리 도형이고, 캐릭터만 아래 모델을 씁니다.

| 모델 | 작가 | 주소 | 라이선스 | 쓰는 곳 |
|---|---|---|---|---|
| Pixel Platformer Blocks 1.0 (`public/models/harubang/`) | Kenney | https://kenney.nl/assets/pixel-platformer-blocks | CC0 | 첫째 칸 「용암을 피해라」 블록 겉면 타일 |
| Fish Pack 2.0 (`public/models/tewak/`) | Kenney | https://kenney.nl/assets/fish-pack | CC0 | 둘째 칸 「바다 생물을 넘어서」 물고기·해초·바위·모래 바닥. 해파리·상어·문어·전복·성게·해삼·거품은 같은 그림체로 코드로 그림(`bosses/tewak/sprites.js`) |
| Platformer Bricks (`public/models/dongbaek/`) | Kenney | https://kenney.nl/assets/platformer-bricks | CC0 | 셋째 칸 「오름을 오르다」 돌·진흙 발판, 쉼터 땅 윗면(풀·돌), 풀 한 포기. 나무 발판·절벽·먼 산은 코드로 그림(`bosses/dongbaek/`) |
| Skyboxes 1.0 (`public/models/hallasan/`) | Kenney | https://kenney.nl/assets/skyboxes | CC0 | 다섯째 칸 「제주도를 지켜라」 하늘 배경(`skybox-morning.png` 를 주황빛으로 다시 칠해 씀, `bosses/hallasan/sky.js`) |
| Modular Cave Kit 1.0 (`public/models/hallasan/phase2/`) | Kenney | https://kenney.nl/assets/modular-cave-kit | CC0 | 「제주도를 지켜라」 한라산 내부 그래픽 자료(미리보기 그림만 올라옴 — 동굴은 이 모양을 따라 주황·갈색으로 직접 만듦, `bosses/hallasan/inside.js`) |
| Animated Characters Protagonists 1.2 (`public/models/kenney-protagonists/`) | Kenney | https://kenney.nl/assets/animated-characters-protagonists | CC0 | 귤봇(주인공·친구들). 옷 그림은 쓰지 않고 코드로 로봇 피부를 그려 입힘(`src/shared/hero.js`) |
| 첫 화면 그림 타이틀(`public/img/title/`) | 프로젝트 팀 자체 제작 | - | 팀 소유 | 시작 화면 배경·바다·로고·새싹. 번개·물결·반짝임은 코드(`src/title/painted-title.*`) |
| 오프닝 그림 만화(`public/img/comic/`, `src/title/comic-art.js`) | 프로젝트 팀 자체 제작 | - | 팀 소유 | 첫 화면 그림에서 오려 낸 귤봇·로봇·감귤·돌하르방 + 그 그림체로 새로 그린 악령·한라산 얼굴·동백꽃·테왁·친구 귤봇(SVG) |

## 라이브러리
- three.js (MIT)
- Vite (MIT)
