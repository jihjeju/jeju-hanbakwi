"use client";

// 내 정보(몸무게·페이스·수준·선호 거리 등)와 "처음 인사를 봤는지"를 이 브라우저(localStorage)에 기억합니다.
// 로그인 없이(비회원) 씁니다. 저장이 막혀도 이 탭에서는 동작하도록 메모리에 둡니다. 계산은 lib/profile.ts.
import { useSyncExternalStore } from "react";
import { DEFAULT_PROFILE, parseProfile, type Profile } from "@/lib/profile";

const KEY = "jeju-oreum:profile";
const WELCOMED = "jeju-oreum:welcomed";
const EVENT = "jeju-oreum:profile";
const memory: Record<string, string | null> = {};

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? memory[key] ?? null;
  } catch {
    return memory[key] ?? null;
  }
}

function writeRaw(key: string, value: string) {
  memory[key] = value;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 저장이 막혀도 memory 로 이 탭에서는 동작
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// 같은 저장 글이면 같은 객체(useSyncExternalStore 규칙)
let cachedRaw: string | null = null;
let cached: Profile = DEFAULT_PROFILE;
function readProfile(): Profile {
  const raw = readRaw(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseProfile(raw);
  }
  return cached;
}

export function useProfile() {
  const profile = useSyncExternalStore(subscribe, readProfile, () => DEFAULT_PROFILE);
  // 서버에서 그릴 때는 "봤음"으로 둬서 인사 창이 깜빡이지 않게, 브라우저에서 처음이면 띄움
  const welcomed = useSyncExternalStore(subscribe, () => readRaw(WELCOMED) === "1", () => true);
  const saved = useSyncExternalStore(subscribe, () => readRaw(KEY) !== null, () => false);
  return {
    profile,
    welcomed,
    saved, // 내 정보를 한 번이라도 저장했는지 (맞춤 추천 버튼을 보일지)
    save: (p: Profile) => writeRaw(KEY, JSON.stringify(p)),
    markWelcomed: () => writeRaw(WELCOMED, "1"),
  };
}
