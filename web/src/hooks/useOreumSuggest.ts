"use client";

// 검색 칸 추천: 쓰는 글자(초성만 맞아도)와 맞는 오름 이름을 5개까지, 키보드(↑↓·Enter·Esc)로 고르기.
// 맞추기 계산은 lib/hangul.ts 의 suggest(순수 함수, 테스트 있음)가 합니다.
import { useState } from "react";
import { suggest } from "@/lib/hangul";

export function useOreumSuggest(names: string[], initial: string) {
  const [text, setText] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1); // 키보드로 고른 추천(-1 = 없음)

  const items = open ? suggest(names, text, 5) : [];

  function change(value: string) {
    setText(value);
    setOpen(true);
    setActive(-1);
  }

  /** ↑↓ 로 고르기, Esc 로 닫기. Enter 는 폼 제출에서 처리합니다. */
  function keyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return; // 한글을 조합하는 중에는 건드리지 않음
    if (e.key === "ArrowDown" && items.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp" && items.length) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  /** 지금 키보드로 고른 추천 이름(없으면 쓴 글자 그대로) */
  const chosen = active >= 0 && items[active] ? items[active].name : text;

  return { text, items, active, setActive, chosen, change, keyDown, close: () => setOpen(false), setText };
}
