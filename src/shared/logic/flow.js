// 게임 전체 흐름(화면 상태) 전이표.
//
// title ──start──▶ intro ──ready──▶ fight ──bossDown──▶ clear ──next──▶ intro (다음 라운드)
//                                      │                    └─(마지막 라운드)──▶ ending
//                                      └──playerDown──▶ defeat ──retry──▶ intro (같은 라운드)
//                                                              └──quit──▶ title
// fight ⇄ paused (pause / resume)

export const TOTAL_ROUNDS = 1; // 보스 페이지 하나 = 라운드 하나. 여러 라운드면 nextFlow 에 개수를 넘깁니다.

export function initialFlow() {
  return { screen: 'title', round: 0 };
}

export function nextFlow(state, event, totalRounds = TOTAL_ROUNDS) {
  const { screen, round } = state;
  switch (event) {
    case 'start':
      return screen === 'title' || screen === 'ending' ? { screen: 'intro', round: 0 } : state;
    case 'ready':
      return screen === 'intro' ? { screen: 'fight', round } : state;
    case 'pause':
      return screen === 'fight' ? { screen: 'paused', round } : state;
    case 'resume':
      return screen === 'paused' ? { screen: 'fight', round } : state;
    case 'bossDown':
      return screen === 'fight' ? { screen: 'clear', round } : state;
    case 'playerDown':
      return screen === 'fight' ? { screen: 'defeat', round } : state;
    case 'next':
      if (screen !== 'clear') return state;
      return round + 1 >= totalRounds
        ? { screen: 'ending', round }
        : { screen: 'intro', round: round + 1 };
    case 'retry':
      return screen === 'defeat' || screen === 'paused' ? { screen: 'intro', round } : state;
    case 'quit':
      return { screen: 'title', round: 0 };
    default:
      return state;
  }
}

// 라운드를 바로 골라 시작(제목 화면의 라운드 선택).
export function jumpToRound(round, totalRounds = TOTAL_ROUNDS) {
  const r = Math.max(0, Math.min(totalRounds - 1, round | 0));
  return { screen: 'intro', round: r };
}
