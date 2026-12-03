"use client";

// 지금 테마(밝게·어둡게)를 읽고 바꿉니다. 처음 테마는 layout.tsx 의 THEME_INIT_SCRIPT 가 <html class="dark"> 로 미리 정해 둡니다.
// 고른 적이 없으면 기기 설정이 바뀔 때 따라 바뀝니다. 규칙은 lib/theme.ts.
import { useSyncExternalStore } from "react";
import { THEME_KEY, parseTheme, resolveTheme, type Theme } from "@/lib/theme";

const EVENT = "jeju-oreum:theme";
const SYSTEM_DARK = "(prefers-color-scheme: dark)";

function readSaved(): Theme | null {
  try {
    return parseTheme(window.localStorage.getItem(THEME_KEY));
  } catch {
    return null;
  }
}

/** 저장한 값·기기 설정으로 <html> 의 dark 표시를 다시 맞춤 */
function apply() {
  const theme = resolveTheme(readSaved(), window.matchMedia(SYSTEM_DARK).matches);
  document.documentElement.classList.toggle("dark", theme === "dark");
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(SYSTEM_DARK);
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", apply); // 다른 탭에서 바꿨을 때
  media.addEventListener("change", apply); // 기기 설정이 바뀌었을 때(고른 적 없으면 따라감)
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", apply);
    media.removeEventListener("change", apply);
  };
}

const read = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

export function useTheme() {
  // 서버에서 그릴 때는 밝게(스위치 모양만 — 실제 색은 html.dark 로 이미 맞춰져 있음)
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const setTheme = (t: Theme) => {
    try {
      window.localStorage.setItem(THEME_KEY, t);
    } catch {
      // 저장이 막혀도 이 화면에서는 바뀜
      document.documentElement.classList.toggle("dark", t === "dark");
      window.dispatchEvent(new Event(EVENT));
      return;
    }
    apply();
  };
  return { theme, setTheme };
}
