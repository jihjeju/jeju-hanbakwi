// 불러오는 중 화면: 도는 동그라미 대신 뛰는 사람 (react-dom/server 로 글만 뽑아 확인 — 브라우저 환경 없이)
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Loading } from "./States";

describe("불러오는 중", () => {
  const html = renderToStaticMarkup(createElement(Loading, { text: "코스를 불러오는 중이에요..." }));

  it("뛰는 사람 그림과 글을 보여 주고, 화면 읽기 프로그램에는 글만", () => {
    expect(html).toContain('role="status"');
    expect(html).toContain("코스를 불러오는 중이에요...");
    expect(html).toMatch(/<svg[^>]*class="runner[^"]*"[^>]*aria-hidden="true"/);
    expect(html).not.toContain("animate-spin");
  });

  it("앞·뒤 팔다리가 둘씩, 땅 점선 하나", () => {
    expect(html.match(/runner-thigh/g)).toHaveLength(2);
    expect(html.match(/runner-arm/g)).toHaveLength(2);
    expect(html.match(/runner-ground/g)).toHaveLength(1);
  });
});
