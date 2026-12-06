// 「제주도를 지켜라」(한라산) — 다섯째 칸, 마지막 보스. 이 파일을 진짜 게임으로 바꿔 주세요. (bosses/hallasan/BRIEF.md 참고)
import { MOODS } from '../../src/shared/stage.js';
import { showPlaceholder } from '../../src/shared/placeholder.js';

showPlaceholder({
  mood: MOODS.volcano,
  floor: 0x5a8f4a,
  sea: true,
  bossColor: 0x5b2a8c,
  bossName: '제주도를 지켜라',
  place: '한라산',
  type: '마지막 칸',
});
