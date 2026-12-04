"use client";

// 휴대폰에서 지도 위를 한 손가락으로 끌면(= 페이지를 내리는 중) "두 손가락으로 움직여요" 를 잠깐 보여 줍니다.
// 지도 상자(position: relative) 안에 넣으면, 그 상자에서 일어나는 손가락 움직임을 봅니다.
import { useEffect, useRef, useState } from "react";
import { MAP_HINT } from "@/lib/brand";
import { isTouchScreen } from "@/lib/mapStyle";

export function MapTouchHint() {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host || !isTouchScreen()) return;
    let timer: number | undefined;
    const onMove = (e: TouchEvent) => {
      // 두 손가락이면 지도를 움직이는 중이라 안내를 거둠
      if (e.touches.length !== 1) return setShow(false);
      setShow(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setShow(false), 1200);
    };
    host.addEventListener("touchmove", onMove, { passive: true });
    return () => {
      host.removeEventListener("touchmove", onMove);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[600] flex items-center justify-center rounded-card bg-stone-dark/70 text-sm font-semibold text-white transition-opacity duration-300 ${
        show ? "opacity-100" : "opacity-0"
      }`}
    >
      {MAP_HINT.twoFingers}
    </div>
  );
}
