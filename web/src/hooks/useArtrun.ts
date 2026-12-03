"use client";

// 아트런 상태: 내 위치 칸(켜면 브라우저에 위치를 물음) · 만든 코스 · 고른 후보 · 만드는 중 · 오류.
// "아트런 만들기"는 서버 액션(app/artrun/actions.ts)으로 api 를 부릅니다. 내 위치는 서버에 저장하지 않습니다.
import { useState, useTransition } from "react";
import { makeArtrun } from "@/app/artrun/actions";
import { roundPosition } from "@/lib/artrun";
import { locateFailure, type LocateStatus } from "@/lib/course";
import type { ArtRun } from "@/lib/types";

export function useArtrun() {
  const [run, setRun] = useState<ArtRun | null>(null);
  const [picked, setPicked] = useState(1);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [useMine, setUseMine] = useState(false); // 내 위치 칸
  const [locate, setLocate] = useState<LocateStatus>("idle");
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);

  /** 내 위치 칸 켜기·끄기. 켜면 바로 위치를 물어 둠(만들기를 누를 때 기다리지 않게) */
  function toggleMine() {
    if (useMine) {
      setUseMine(false);
      return;
    }
    setUseMine(true);
    if (!("geolocation" in navigator)) {
      setLocate("unsupported");
      return;
    }
    setLocate("finding");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition(roundPosition(pos.coords.latitude, pos.coords.longitude));
        setLocate("idle");
      },
      (err) => setLocate(locateFailure(err.code)),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  /** 아트런 만들기: 내 위치 칸이 켜져 있으면 내 위치에서 출발, 아니면 시내 코스 중 아무거나 (지금 도형은 빼고) */
  function make() {
    const exclude = run?.shape.key ?? "";
    const at = useMine ? position : null;
    startTransition(async () => {
      const res = await makeArtrun(at ? { ...at, exclude } : { exclude });
      if (res.error !== undefined) {
        setError(res.error);
        return;
      }
      setError("");
      setRun(res.run);
      setPicked(1);
    });
  }

  // 내 위치 칸을 켰는데 아직 위치가 없으면 만들 수 없음
  const canMake = !pending && (!useMine || position !== null);

  return { run, picked, setPicked, error, pending, useMine, locate, position, toggleMine, make, canMake };
}
