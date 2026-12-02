"use client";

// 지도 모양(그림 지도 ↔ 기본 지도)을 기억합니다. 이 브라우저에만 저장(localStorage)하고,
// 저장이 막힌 환경(사생활 보호 창 등)에서도 화면은 그대로 동작합니다. 목록 지도와 상세 지도가 같은 값을 씁니다.
import { useSyncExternalStore } from "react";
import { DEFAULT_MAP_STYLE, parseMapStyle, type MapStyle } from "@/lib/mapStyle";

const KEY = "jeju-oreum:map-style";
const EVENT = "jeju-oreum:map-style";

// 저장이 막혔을 때를 위한 기억(이 탭에서만, 새로 고침하면 사라짐)
let memory: MapStyle | null = null;

function read(): MapStyle {
  try {
    const saved = window.localStorage.getItem(KEY);
    return saved === null && memory ? memory : parseMapStyle(saved);
  } catch {
    return memory ?? DEFAULT_MAP_STYLE;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange); // 다른 탭에서 바꿔도 따라감
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useMapStyle() {
  // 서버에서 그릴 때는 기본값(그림 지도), 브라우저에서는 저장한 값
  const style = useSyncExternalStore(subscribe, read, () => DEFAULT_MAP_STYLE);

  function toggle() {
    const next: MapStyle = style === "illust" ? "basic" : "illust";
    memory = next;
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // 저장이 막혀도 memory 로 이 탭에서는 바뀜
    }
    window.dispatchEvent(new Event(EVENT));
  }

  return { style, toggle };
}
