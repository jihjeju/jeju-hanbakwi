// 기준 안내의 게임 배너: 그림이 보이고(대체 텍스트 포함), 누르면 새 탭으로 게임 주소가 열리는지
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameBanner } from "./GameBanner";
import { GAME_BANNER } from "@/lib/brand";

describe("게임 배너", () => {
  const html = renderToStaticMarkup(createElement(GameBanner));

  it("누르면 게임 주소를 새 탭으로 연다", () => {
    expect(GAME_BANNER.url).toBe("/game/index.html");
    expect(html).toContain(`href="${GAME_BANNER.url}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("휴대폰 그림과 넓은 화면 그림, 대체 텍스트가 있다", () => {
    expect(html).toContain(`src="${GAME_BANNER.mobileImage}"`);
    expect(html).toMatch(/<source media="\(min-width: 768px\)" srcSet="\/banner\/jeju-game-wide\.webp"/i);
    expect(html).toContain(`alt="${GAME_BANNER.alt}"`);
    expect(GAME_BANNER.alt).toContain("제주를 찾아서");
  });

  it("움직임 클래스와 '플레이 하러 가기' 칩이 있고, 칩은 화면 읽기에서 건너뛴다", () => {
    expect(html).toContain('class="game-banner ');
    expect(GAME_BANNER.cta).toBe("플레이 하러 가기 ▶");
    expect(html).toContain(`<span class="game-banner-cta" aria-hidden="true">${GAME_BANNER.cta}</span>`);
  });

  it("먹구름 · 바다 · 머리 · 제목 조각이 있고, 모두 화면 읽기에서 건너뛴다", () => {
    for (const part of ["gb-cloud", "gb-sea", "gb-head", "gb-title"]) {
      expect(html).toMatch(new RegExp(`<div class="[^"]*${part}" aria-hidden="true"></div>`));
    }
  });
});
