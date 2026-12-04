"use client";

// 코스 찾기 필터(거리 칩·난이도·정렬·위치)를 주소의 쿼리로 바꿔 이동합니다.
// 필터를 주소에 두면 새로 고침·뒤로 가기·링크 공유를 해도 같은 결과가 나옵니다.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LIST_SIZE, locateFailure, type CourseFilters, type LocateStatus } from "@/lib/course";
import { buildQuery } from "@/lib/format";

export function useCourseFilters(current: CourseFilters) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [locate, setLocate] = useState<LocateStatus>("idle");

  /**
   * 필터를 바꿔 이동합니다. 거리·난이도·정렬·검색·위치를 바꾸면 "더 보기"와 "고른 코스"는 처음으로 돌립니다.
   * (개수·고른 코스만 바꿀 때는 { size } / { pick } 만 넘깁니다)
   */
  function go(next: Partial<CourseFilters>) {
    const onlyListChange = Object.keys(next).every((k) => k === "size" || k === "pick");
    const f = { ...current, ...(onlyListChange ? {} : { size: LIST_SIZE, pick: null }), ...next };
    const query = buildQuery({
      band: f.band,
      difficulty: f.difficulty,
      sort: f.sort === "near" ? "" : f.sort, // 기본값은 주소에서 생략
      // 기준점(제주시청)일 때는 위치를 주소에 넣지 않습니다. 내 위치는 약 100m 단위로만 줄여 넣습니다(정확한 위치가 링크로 퍼지지 않게).
      lat: f.myPosition ? f.lat.toFixed(3) : "",
      lng: f.myPosition ? f.lng.toFixed(3) : "",
      q: f.q,
      size: f.size === LIST_SIZE ? "" : f.size, // 기본 10개는 주소에서 생략
      pick: f.pick ?? "",
    });
    startTransition(() => router.replace(`/${query}`, { scroll: false }));
  }

  /**
   * 브라우저에 내 위치를 묻고, 받으면 내 위치에서 가까운 10개를 첫 화면과 같은 모양으로 다시 찾습니다.
   * (가까운 순으로 바꾸고 검색어도 지움 — 검색 결과 안에서만 가까운 순이면 "내 근처 코스"가 안 보여서. 거리·난이도 칩은 그대로)
   * 위치는 서버에 저장하지 않습니다.
   */
  function locateMe() {
    if (!("geolocation" in navigator)) {
      setLocate("unsupported");
      return;
    }
    setLocate("finding");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocate("idle");
        go({ lat: pos.coords.latitude, lng: pos.coords.longitude, myPosition: true, sort: "near", q: "" });
      },
      // 실패 이유(권한 거부 · 위치 못 찾음 · 시간 초과)마다 안내를 다르게 보여 줍니다.
      (err) => setLocate(locateFailure(err.code)),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return { go, locateMe, locate, pending };
}
