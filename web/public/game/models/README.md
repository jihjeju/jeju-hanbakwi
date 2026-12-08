# 모델 넣는 곳

Sketchfab 에서 받은 모델을 **glTF Binary(.glb)** 로 이 폴더에 넣습니다.
코드에서는 `./models/파일이름.glb` 로 불러옵니다(빌드 후에도 같은 경로).

1. Sketchfab 모델 페이지 → Download 3D Model → glTF 형식 받기
2. 라이선스 확인(CC-BY 면 출처 표기 필수) → `CREDITS.md` 에 기록
3. 크기가 크면: `npx @gltf-transform/cli optimize 원본.glb 결과.glb --texture-compress webp`

## 지금 들어 있는 것
- `kenney-protagonists/` : Kenney 의 Animated Characters Protagonists(CC0).
  - `characters/*.glb` 캐릭터 몸(뼈 있음), `animations/*.glb` 동작(idle, run, jump, crouch, punch, kick, attack, shoot, walk, death)
  - 코드는 `src/shared/hero.js` 의 `createHero()` 가 불러 씁니다. 동작 하나 더 쓰기: `hero.play('kick')`
