"use client";

// 코스 찾기 필터(거리 칩·난이도·정렬·위치)를 주소의 쿼리로 바꿔 이동합니다.
// 필터를 주소에 두면 새로 고침·뒤로 가기·링크 공유를 해도 같은 결과가 나옵니다.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { locateFailure, type CourseFilters, type LocateStatus } from "@/lib/course";
import { buildQuery } from "@/lib/format";

export function useCourseFilters(current: CourseFilters) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [locate, setLocate] = useState<LocateStatus>("idle");

  function go(next: Partial<CourseFilters>) {
    const f = { ...current, ...next };
    const query = buildQuery({
      band: f.band,
      difficulty: f.difficulty,
      sort: f.sort === "near" ? "" : f.sort, // 기본값은 주소에서 생략
      // 기준점(제주시청)일 때는 위치를 주소에 넣지 않습니다. 내 위치는 약 100m 단위로만 줄여 넣습니다(정확한 위치가 링크로 퍼지지 않게).
      lat: f.myPosition ? f.lat.toFixed(3) : "",
      lng: f.myPosition ? f.lng.toFixed(3) : "",
      q: f.q,
    });
    startTransition(() => router.replace(`/${query}`, { scroll: false }));
  }

  /** 브라우저에 내 위치를 묻고, 받으면 가까운 순으로 다시 찾습니다. 위치는 서버에 저장하지 않습니다. */
  function locateMe() {
    if (!("geolocation" in navigator)) {
      setLocate("unsupported");
      return;
    }
    setLocate("finding");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocate("idle");
        go({ lat: pos.coords.latitude, lng: pos.coords.longitude, myPosition: true, sort: "near" });
      },
      // 실패 이유(권한 거부 · 위치 못 찾음 · 시간 초과)마다 안내를 다르게 보여 줍니다.
      (err) => setLocate(locateFailure(err.code)),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return { go, locateMe, locate, pending };
}
