// 기준 안내 맨 아래 "제주를 찾아서" 게임 배너. 누르면 게임을 새 탭에서 열어 지금 화면은 그대로 둬요.
// 휴대폰은 덜 긴 3:1 그림, 넓은 화면(md 이상)은 4:1 그림 — <picture> 가 화면 폭에 맞는 한 장만 받아요.
import { GAME_BANNER } from "@/lib/brand";

export function GameBanner() {
  return (
    <a
      href={GAME_BANNER.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block overflow-hidden rounded-card border border-line transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
    >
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
    </a>
  );
}
