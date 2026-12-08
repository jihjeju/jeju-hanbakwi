// 기준 안내 맨 아래 "제주를 찾아서" 게임 배너. 누르면 게임을 새 탭에서 열어 지금 화면은 그대로 둬요.
// 게임 첫 화면처럼 제목 · 먹구름 · 바다 · 머리가 움직이고, 빛이 지나가고 "플레이 하러 가기" 칩이 움직여 눌러 보고 싶게(globals.css 의 .game-banner, 움직임 줄이기 설정이면 멈춤).
// 휴대폰은 덜 긴 3:1 그림, 넓은 화면(md 이상)은 4:1 그림 — <picture> 가 화면 폭에 맞는 한 장만 받아요.
import { GAME_BANNER } from "@/lib/brand";

export function GameBanner() {
  return (
    <a
      href={GAME_BANNER.url}
      target="_blank"
      rel="noopener noreferrer"
      className="game-banner block overflow-hidden rounded-card border border-line focus-visible:outline-2 focus-visible:outline-primary"
    >
      <div className="game-banner-art">
        <picture>
          <source media="(min-width: 768px)" srcSet={GAME_BANNER.wideImage} width={2000} height={500} />
          <img
            src={GAME_BANNER.mobileImage}
            alt={GAME_BANNER.alt}
            width={1134}
            height={378}
            loading="lazy"
            className="block h-auto w-full"
          />
        </picture>
        {/* 그림에서 오려 움직이는 조각들(먹구름 · 바다 · 머리 · 제목) — 꾸밈이라 화면 읽기에서 건너뜀 */}
        <div className="gb-cut gb-cloud" aria-hidden="true" />
        <div className="gb-sea" aria-hidden="true" />
        <div className="gb-cut gb-head" aria-hidden="true" />
        <div className="gb-cut gb-title" aria-hidden="true" />
      </div>
      {/* 그림의 대체 텍스트가 이미 설명하므로 칩은 화면 읽기에서 건너뜀 */}
      <span className="game-banner-cta" aria-hidden="true">
        {GAME_BANNER.cta}
      </span>
    </a>
  );
}
