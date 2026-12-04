// 한글 검색 도우미 (순수 함수 — 화면 없이 테스트합니다: hangul.test.ts)
//  - "ㅅㅂ" 처럼 초성(첫 자음)만 넣어도 "새별오름" 이 맞게
//  - "새벼" 처럼 마지막 글자를 아직 쓰는 중이어도 "새별" 이 맞게
//  - 맞은 글자의 자리를 돌려줘서 화면이 그 글자만 주황색으로 칠할 수 있게

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const FIRST = 0xac00; // "가"
const LAST = 0xd7a3; // "힣"

type Parts = { cho: number; jung: number; jong: number };

/** 완성된 한글 한 글자를 초성·중성·종성 번호로 나눕니다. 한글이 아니면 null. */
function split(ch: string): Parts | null {
  const code = ch.charCodeAt(0);
  if (code < FIRST || code > LAST) return null;
  const n = code - FIRST;
  return { cho: Math.floor(n / 588), jung: Math.floor((n % 588) / 28), jong: n % 28 };
}

/** 글자들의 초성만: "새별오름" → "ㅅㅂㅇㄹ" (한글이 아닌 글자는 그대로) */
export function chosung(text: string): string {
  return [...text].map((ch) => {
    const p = split(ch);
    return p ? CHO[p.cho] : ch;
  }).join("");
}

/** 검색 글자 하나(q)가 이름 글자 하나(n)에 맞는가 */
function charMatches(q: string, n: string, isLast: boolean): boolean {
  if (q === n) return true;
  const cho = CHO.indexOf(q);
  if (cho >= 0) return split(n)?.cho === cho; // 초성만: "ㅅ" ↔ "새"
  if (!isLast) return false;
  // 마지막 글자를 쓰는 중: 받침 없는 "벼" ↔ "별"
  const qp = split(q);
  const np = split(n);
  return !!qp && !!np && qp.jong === 0 && qp.cho === np.cho && qp.jung === np.jung;
}

/** 이름에서 검색어가 맞는 첫 자리(시작, 끝). 없으면 null. 빈칸은 무시하지 않고 그대로 비교합니다. */
export function findMatch(name: string, query: string): [number, number] | null {
  const n = [...name];
  const q = [...query.trim()];
  if (q.length === 0 || q.length > n.length) return null;
  for (let start = 0; start + q.length <= n.length; start++) {
    if (q.every((qc, i) => charMatches(qc, n[start + i], i === q.length - 1))) return [start, start + q.length];
  }
  return null;
}

export type Suggestion = { name: string; match: [number, number] };

/**
 * 이름 목록에서 검색어와 맞는 것을 limit 개까지: 앞에서부터 맞는 이름 → 맞는 자리가 앞인 이름 → 짧은 이름 → 가나다 순.
 * 같은 이름은 한 번만.
 */
export function suggest(names: string[], query: string, limit = 5): Suggestion[] {
  const seen = new Set<string>();
  const found: Suggestion[] = [];
  for (const name of names) {
    if (seen.has(name)) continue;
    seen.add(name);
    const match = findMatch(name, query);
    if (match) found.push({ name, match });
  }
  found.sort(
    (a, b) => a.match[0] - b.match[0] || a.name.length - b.name.length || a.name.localeCompare(b.name, "ko"),
  );
  return found.slice(0, limit);
}

/** 이름을 [앞, 맞은 글자, 뒤] 세 조각으로 (화면에서 가운데만 주황색으로 칠하기) */
export function splitByMatch(name: string, match: [number, number]): [string, string, string] {
  const n = [...name];
  return [n.slice(0, match[0]).join(""), n.slice(match[0], match[1]).join(""), n.slice(match[1]).join("")];
}

/** 이름 뒤에 "과/와" 를 붙입니다: 받침이 있으면 "과", 없으면 "와". (한글이 아니면 "과(와)") */
export function withGwa(name: string): string {
  const p = split(name.trim().slice(-1));
  if (!p) return `${name}과(와)`;
  return `${name}${p.jong ? "과" : "와"}`;
}
