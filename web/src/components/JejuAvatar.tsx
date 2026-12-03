// 프로필 그림: 직접 그린 단순한 제주 일러스트 11개 (남의 그림을 쓰지 않음). 색은 globals.css 토큰만 씁니다.
// 이름 목록은 lib/profile.ts 의 AVATARS. 고르기 전(null)이면 사람 모양.
import { UserRound } from "lucide-react";
import type { AvatarId } from "@/lib/profile";

const C = {
  stone: "var(--color-stone)",
  stoneDark: "var(--color-stone-dark)",
  sea: "var(--color-sea)",
  camellia: "var(--color-camellia)",
  skin: "var(--color-skin)",
  green: "var(--color-primary)",
  greenDark: "var(--color-primary-dark)",
  orange: "var(--color-accent)",
  yellow: "var(--color-crown)",
  brown: "var(--color-oreum)",
  white: "#fff",
};

// viewBox 0 0 48 48 안의 그림 (바탕 원은 감싸는 쪽에서 그림)
const DRAWINGS: Record<AvatarId, React.ReactNode> = {
  dolharubang: (
    <>
      <rect x="14" y="14" width="20" height="30" rx="9" fill={C.stone} />
      <path d="M12 17 Q24 2 36 17 Z" fill={C.stoneDark} />
      <circle cx="19.5" cy="22" r="3" fill={C.white} />
      <circle cx="28.5" cy="22" r="3" fill={C.white} />
      <circle cx="19.5" cy="22" r="1.4" fill={C.stoneDark} />
      <circle cx="28.5" cy="22" r="1.4" fill={C.stoneDark} />
      <ellipse cx="24" cy="28" rx="3" ry="3.5" fill={C.stoneDark} />
      <rect x="16" y="34" width="16" height="3" rx="1.5" fill={C.stoneDark} />
      <rect x="17" y="38.5" width="14" height="3" rx="1.5" fill={C.stoneDark} />
    </>
  ),
  hallabong: (
    <>
      <circle cx="24" cy="29" r="14" fill={C.orange} />
      <circle cx="24" cy="15" r="5.5" fill={C.orange} />
      <path d="M24 10 Q30 4 35 8 Q30 12 24 10 Z" fill={C.green} />
      <ellipse cx="18" cy="24" rx="3" ry="4.5" fill={C.white} opacity="0.35" />
    </>
  ),
  tangerine: (
    <>
      <ellipse cx="24" cy="28" rx="15" ry="13" fill={C.orange} />
      <path d="M24 15 Q16 8 10 12 Q16 18 24 15 Z" fill={C.green} />
      <path d="M24 15 Q32 7 39 11 Q32 18 24 15 Z" fill={C.greenDark} />
      <circle cx="24" cy="15.5" r="1.8" fill={C.greenDark} />
      <ellipse cx="17.5" cy="25" rx="3" ry="4" fill={C.white} opacity="0.35" />
    </>
  ),
  haenyeo: (
    <>
      <path d="M0 35 Q6 32 12 35 T24 35 T36 35 T48 35 V48 H0 Z" fill={C.sea} />
      <circle cx="19" cy="24" r="11" fill={C.stoneDark} />
      <ellipse cx="19" cy="27" rx="7" ry="6" fill={C.skin} />
      <rect x="11.5" y="19.5" width="15" height="6.5" rx="3.2" fill={C.sea} stroke={C.white} strokeWidth="1.2" />
      <circle cx="36" cy="36" r="7" fill={C.orange} />
      <path d="M29.5 36 H42.5" stroke={C.white} strokeWidth="1.5" />
      <path d="M0 40 Q6 37 12 40 T24 40 T36 40 T48 40" fill="none" stroke={C.white} strokeWidth="1.2" opacity="0.6" />
    </>
  ),
  pony: (
    <>
      <path d="M13 44 L17 28 Q16 15 27 12 L30 6 L32 12 Q37 15 38 21 L41 30 Q42 35 37 34 L31 31 L29 44 Z" fill={C.brown} />
      <path d="M27 12 Q18 14 16 26 L13 36 Q11 24 15 17 Q20 11 27 12 Z" fill={C.stoneDark} />
      <circle cx="32" cy="20" r="1.8" fill={C.white} />
      <circle cx="38.5" cy="31" r="1" fill={C.stoneDark} />
    </>
  ),
  camellia: (
    <>
      <path d="M8 40 Q14 28 24 30 Q16 36 8 40 Z" fill={C.green} />
      <path d="M40 40 Q34 28 24 30 Q32 36 40 40 Z" fill={C.greenDark} />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx="24" cy="14" r="7" fill={C.camellia} transform={`rotate(${a} 24 22)`} />
      ))}
      <circle cx="24" cy="22" r="4.5" fill={C.yellow} />
    </>
  ),
  hallasan: (
    <>
      <ellipse cx="12" cy="13" rx="6" ry="3" fill={C.white} opacity="0.8" />
      <path d="M3 42 L19 16 Q24 11 29 16 L45 42 Z" fill={C.green} />
      <path d="M15.5 22 L19 16 Q24 11 29 16 L32.5 22 Q28 19.5 24 22 Q20 19.5 15.5 22 Z" fill={C.white} />
      <ellipse cx="24" cy="15.5" rx="3" ry="1.2" fill={C.sea} />
    </>
  ),
  seongsan: (
    <>
      <circle cx="35" cy="14" r="6" fill={C.orange} />
      <path d="M5 37 L11 22 L15 24 L19 19 L24 22 L29 19 L33 24 L37 22 L43 37 Z" fill={C.greenDark} />
      <path d="M0 36 H48 V48 H0 Z" fill={C.sea} />
      <path d="M4 41 Q8 39 12 41 M20 43 Q24 41 28 43 M34 41 Q38 39 42 41" fill="none" stroke={C.white} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
    </>
  ),
  canola: (
    <>
      <path d="M14 44 V26 M24 44 V18 M34 44 V28" stroke={C.green} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M24 34 Q30 30 33 33 M14 36 Q9 33 7 35" fill="none" stroke={C.green} strokeWidth="2" strokeLinecap="round" />
      {[
        [14, 24],
        [24, 15],
        [34, 26],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          {[0, 90, 180, 270].map((a) => (
            <circle key={a} cx={x} cy={y - 3.5} r="3.3" fill={C.yellow} transform={`rotate(${a} ${x} ${y})`} />
          ))}
          <circle cx={x} cy={y} r="1.8" fill={C.orange} />
        </g>
      ))}
    </>
  ),
  blackpig: (
    <>
      <path d="M12 16 L10 6 L20 12 Z" fill={C.stoneDark} />
      <path d="M36 16 L38 6 L28 12 Z" fill={C.stoneDark} />
      <circle cx="24" cy="27" r="15" fill={C.stoneDark} />
      <circle cx="18" cy="23" r="1.8" fill={C.white} />
      <circle cx="30" cy="23" r="1.8" fill={C.white} />
      <ellipse cx="24" cy="32" rx="7" ry="5" fill={C.stone} />
      <ellipse cx="21.5" cy="32" rx="1.4" ry="2" fill={C.stoneDark} />
      <ellipse cx="26.5" cy="32" rx="1.4" ry="2" fill={C.stoneDark} />
    </>
  ),
  dolphin: (
    <>
      <path d="M9 31 C12 18 26 11 37 15 L44 15 L39 19 C35 20 31 23 28 27 L30 33 L24 29 C19 31 14 32 9 31 Z" fill={C.sea} />
      <path d="M22 15 L27 8 L28 15 Z" fill={C.sea} />
      <path d="M9 31 L4 27 M9 31 L5 35" stroke={C.sea} strokeWidth="3" strokeLinecap="round" />
      <circle cx="35" cy="17" r="1.2" fill={C.white} />
      <path d="M2 41 Q8 37 14 41 T26 41 T38 41 T48 41" fill="none" stroke={C.sea} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    </>
  ),
};

/** 동그란 프로필 그림. className 으로 크기(size-9 등)를 정합니다. */
export function JejuAvatar({ avatar, className = "size-9" }: { avatar: AvatarId | null; className?: string }) {
  if (!avatar) {
    return (
      <span className={`grid place-items-center rounded-full bg-primary-soft text-primary ${className}`}>
        <UserRound className="size-1/2" aria-hidden="true" />
      </span>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 overflow-hidden rounded-full bg-primary-soft ${className}`} aria-hidden="true">
      {DRAWINGS[avatar]}
    </svg>
  );
}
