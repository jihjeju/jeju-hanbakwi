// 보스를 깬 기록(브라우저 localStorage 에 남음). 모든 보스가 같이 씁니다.
//   recordClear(storage, 'harubang')   깼을 때 한 번 부름 → { count, first, last }
//   getClear(storage, 'harubang')      기록(없으면 null). 첫 화면 보스 고르기에서 "클리어" 표시용
//   allCleared(storage)               앞의 네 칸을 다 깼는지(다섯째 칸 열기)
// storage 는 localStorage 처럼 getItem/setItem 이 있는 것(시험에서는 가짜를 넣음).
const key = (boss) => `jeju-clear:${boss}`;

export function getClear(storage, boss) {
  try {
    const v = JSON.parse(storage?.getItem(key(boss)) ?? 'null');
    return v && typeof v.count === 'number' && v.count > 0 ? v : null;
  } catch {
    return null;
  }
}

export function recordClear(storage, boss, now = Date.now()) {
  const old = getClear(storage, boss);
  const rec = { count: (old?.count ?? 0) + 1, first: old?.first ?? now, last: now };
  try {
    storage?.setItem(key(boss), JSON.stringify(rec));
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에선 기록만 못 남김
  }
  return rec;
}

// 앞의 네 칸(이걸 다 깨면 보스 고르기 두 번째 쪽의 「제주도를 지켜라」가 열림)
export const FIRST_FOUR = ['harubang', 'tewak', 'dongbaek', 'gamgyul'];

//   allCleared(storage)                 네 칸을 다 깼으면 true
//   allCleared(storage, ['a', 'b'])     주어진 보스를 다 깼으면 true
export function allCleared(storage, bosses = FIRST_FOUR) {
  return bosses.every((b) => getClear(storage, b) !== null);
}
