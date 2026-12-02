"use client";

// 내 정보(몸무게·페이스)로 다시 계산한 예상 시간·칼로리 글. 서버 값 대신 이걸 보여 줍니다(lib/profile.ts).
import { useProfile } from "@/hooks/useProfile";
import { formatMinutes } from "@/lib/course";
import { personalKcal, personalMinutes } from "@/lib/profile";

export function PersonalMinutes({ distanceM, ascentM }: { distanceM: number; ascentM: number }) {
  const { profile } = useProfile();
  return <>{formatMinutes(personalMinutes(distanceM, ascentM, profile))}</>;
}

export function PersonalKcal({ distanceM }: { distanceM: number }) {
  const { profile } = useProfile();
  return <>{personalKcal(distanceM, profile)}kcal</>;
}
