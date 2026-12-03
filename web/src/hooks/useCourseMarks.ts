"use client";

// 즐겨찾기·완주한 코스를 이 브라우저(localStorage)에 기억합니다. 저장이 막혀도(사생활 보호 창 등)
// 이 탭에서는 동작하도록 메모리에 둡니다. 계산은 lib/courseMarks.ts 의 순수 함수가 합니다.
import { useSyncExternalStore } from "react";
import { EMPTY_MARKS, FAV_COOKIE, favCookieValue, hasRun, parseMarks, toggleId, type CourseMarks } from "@/lib/courseMarks";

const KEY = "jeju-oreum:course-marks";
const EVENT = "jeju-oreum:course-marks";
let memory: string | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

// 같은 저장 글이면 같은 객체를 돌려줘야 해서(useSyncExternalStore 규칙) 지난 결과를 기억
let cachedRaw: string | null = null;
let cached: CourseMarks = EMPTY_MARKS;
function read(): CourseMarks {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseMarks(raw);
  }
  return cached;
}

function write(next: CourseMarks) {
  const raw = JSON.stringify(next);
  memory = raw;
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    // 저장이 막혀도 memory 로 이 탭에서는 동작
  }
  window.dispatchEvent(new Event(EVENT));
}

/** 즐겨찾기를 쿠키에도 적어 Next 서버가 목록 맨 위에 올릴 수 있게 합니다. 바뀌었으면 true. */
export function syncFavCookie(fav: number[]): boolean {
  const value = favCookieValue(fav);
  const now = document.cookie.split("; ").find((c) => c.startsWith(`${FAV_COOKIE}=`))?.slice(FAV_COOKIE.length + 1) ?? "";
  if (now === value) return false;
  document.cookie = `${FAV_COOKIE}=${value}; path=/; max-age=${value ? 31_536_000 : 0}; samesite=lax`;
  return true;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 바꿔도 따라감
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useCourseMarks() {
  const marks = useSyncExternalStore(subscribe, read, () => EMPTY_MARKS);
  return {
    marks,
    isFav: (id: number) => marks.fav.includes(id),
    isRan: (id: number) => hasRun(marks, id),
    toggleFav: (id: number) => write({ ...read(), fav: toggleId(read().fav, id) }),
    toggleRan: (id: number) => write({ ...read(), ran: toggleId(read().ran, id) }),
  };
}
