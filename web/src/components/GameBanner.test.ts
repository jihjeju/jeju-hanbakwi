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
});
