// 홈 화면 설치(PWA): 매니페스트 내용과 아이콘 목록. 화면 없이 테스트할 수 있게 순수 함수로 둡니다.
import type { MetadataRoute } from "next";
import { BRAND, PWA } from "./brand";

/**
 * 매니페스트·아이콘 그림·주소창 색은 CSS 변수를 읽지 못해 값을 직접 적습니다.
 * globals.css 의 --color-primary · --color-sand 와 같은 값이어야 합니다 (pwa.test.ts 가 확인).
 */
export const PWA_COLORS = { primary: "#1f7a45", sand: "#f6f8f6" } as const;

/** 아이콘 파일 (app/icons/[name]/route.tsx 가 그림). maskable 은 안드로이드가 동그라미·물방울로 잘라도 산이 남게 여백을 크게 */
export const PWA_ICONS = [
  { name: "icon-192.png", size: 192, maskable: false },
  { name: "icon-512.png", size: 512, maskable: false },
  { name: "maskable-512.png", size: 512, maskable: true },
] as const;

export type PwaIcon = (typeof PWA_ICONS)[number];

export function findIcon(name: string): PwaIcon | undefined {
  return PWA_ICONS.find((i) => i.name === name);
}

export function buildManifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name} - ${BRAND.tagline}`,
    short_name: PWA.shortName,
    description: BRAND.description,
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: PWA_COLORS.sand,
    theme_color: PWA_COLORS.primary,
    icons: PWA_ICONS.map((i) => ({
      src: `/icons/${i.name}`,
      sizes: `${i.size}x${i.size}`,
      type: "image/png",
      purpose: i.maskable ? "maskable" : "any",
    })),
  };
}
