// 밝은 화면·어두운 화면(다크 모드). 고른 것은 이 브라우저(localStorage)에 기억하고, 고른 적이 없으면 밝은 화면으로 시작합니다.
// 기기 다크 설정은 따르지 않습니다 — 처음 들어온 사람이 어두운 화면부터 보면 낯설다는 의견이 있어서.
// 색 값은 globals.css 의 html.dark 한 곳에만 있습니다. 순수 함수만 둡니다(theme.test.ts). 상태는 hooks/useTheme.ts.

export type Theme = "light" | "dark";

export const THEME_KEY = "jeju-oreum:theme";

/** 저장한 글을 테마로 — 고른 적이 없거나 이상한 값이면 null(밝게) */
export function parseTheme(raw: string | null): Theme | null {
  return raw === "light" || raw === "dark" ? raw : null;
}

/** 실제로 보일 테마: 고른 것이 있으면 그것, 없으면 밝게 */
export function resolveTheme(saved: Theme | null): Theme {
  return saved ?? "light";
}

/**
 * 화면이 그려지기 전에 <head> 에서 바로 실행하는 짧은 코드(layout.tsx).
 * React 가 뜬 뒤에 바꾸면 밝은 화면이 잠깐 보였다가 어두워지는 깜빡임이 생겨서, 위 두 함수와 같은 규칙을 글로 한 번 더 적습니다.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem("${THEME_KEY}");document.documentElement.classList.toggle("dark",s==="dark")}catch(e){}})()`;
