"use client";

// 최근 검색어(이 브라우저에만, localStorage)와 마지막 검색어(이 탭에서만, sessionStorage)를 기억합니다.
// 저장이 막힌 환경(사생활 보호 창 등)에서도 화면은 그대로 동작하도록 실패하면 메모리에만 둡니다.
// 계산(더하기·지우기·읽기)은 lib/searchHistory.ts 의 순수 함수가 합니다.
import { useSyncExternalStore } from "react";
import { addSearch, parseHistory, removeSearch } from "@/lib/searchHistory";

const HISTORY_KEY = "jeju-oreum:search-history";
const LAST_KEY = "jeju-oreum:last-search";
const EVENT = "jeju-oreum:search-history";

const memory: Record<string, string | null> = {}; // 저장이 막혔을 때 대신 쓰는 곳

function storageOf(key: string): Storage {
  return key === LAST_KEY ? window.sessionStorage : window.localStorage;
}

function readRaw(key: string): string | null {
  try {
    return storageOf(key).getItem(key) ?? memory[key] ?? null;
  } catch {
    return memory[key] ?? null;
  }
}

function writeRaw(key: string, value: string) {
  memory[key] = value;
  try {
    storageOf(key).setItem(key, value);
  } catch {
    // 저장이 막혀도 memory 로 이 탭에서는 동작
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 지워도 따라감
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// useSyncExternalStore 는 같은 값이면 같은 배열을 돌려줘야 해서, 저장된 글이 그대로면 지난 배열을 다시 씀
let cachedRaw: string | null = null;
let cachedList: string[] = [];
function readHistory(): string[] {
  const raw = readRaw(HISTORY_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedList = parseHistory(raw);
  }
  return cachedList;
}

const EMPTY: string[] = [];

export function useSearchHistory() {
  const history = useSyncExternalStore(subscribe, readHistory, () => EMPTY);
  const lastSearch = useSyncExternalStore(subscribe, () => readRaw(LAST_KEY) ?? "", () => "");

  return {
    history,
    lastSearch,
    /** 검색했을 때: 최근 검색어에 더함 */
    add: (q: string) => writeRaw(HISTORY_KEY, JSON.stringify(addSearch(readHistory(), q))),
    remove: (q: string) => writeRaw(HISTORY_KEY, JSON.stringify(removeSearch(readHistory(), q))),
    clear: () => writeRaw(HISTORY_KEY, "[]"),
    /** 코스 찾기 화면의 검색어(빈 글 포함)를 마지막 검색어로 */
    setLast: (q: string) => {
      if ((readRaw(LAST_KEY) ?? "") !== q) writeRaw(LAST_KEY, q);
    },
  };
}
