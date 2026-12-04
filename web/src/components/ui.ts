// 여러 화면에서 반복해서 쓰는 Tailwind 클래스 묶음. 버튼·칩 모양을 바꾸려면 여기만 고치세요.

const base =
  "inline-flex items-center justify-center gap-2 rounded-pill px-5 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export const btnPrimary = `${base} bg-primary text-white hover:bg-primary-dark`;
export const btnOutline = `${base} border border-line bg-surface text-ink hover:bg-sand`;

/** 칩(거리·난이도 선택). selected 면 초록으로 채워집니다. */
export function chip(selected: boolean) {
  return `inline-flex shrink-0 items-center rounded-pill border px-4 py-2 text-sm font-medium transition-colors ${
    selected
      ? "border-primary bg-primary text-white"
      : "border-line bg-surface text-ink hover:border-primary"
  }`;
}

/** 본문 바로가기 링크: 평소엔 화면 밖, Tab 으로 초점을 받으면 왼쪽 위에 보임 */
export const skipLink =
  "fixed left-3 top-3 z-[3000] -translate-y-24 rounded-pill bg-ink px-4 py-2 text-sm font-semibold text-surface transition-transform focus:translate-y-0";

export const card = "rounded-card border border-line bg-surface";

/** 난이도 배지 색 (lib/course.ts difficultyTone 의 결과별) */
export const difficultyBadge = {
  easy: "bg-easy/10 text-easy",
  normal: "bg-normal/15 text-normal-ink",
  hard: "bg-hard/10 text-hard",
} as const;

/** 출입 상태 배지 색 (lib/course.ts accessTone 의 결과별) */
export const accessBadge = {
  closed: "bg-hard text-white",
  caution: "bg-normal/15 text-normal-ink",
  ok: "bg-primary-soft text-primary",
  unknown: "border border-line bg-sand text-muted",
} as const;
