import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, postChat } from "./api";

const body = { message: "쉬운 코스", history: [] };

afterEach(() => vi.unstubAllGlobals());

describe("코치에게 묻기 postChat", () => {
  it("서버가 꺼져 있으면 알아들을 수 있는 오류", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(postChat(body)).rejects.toMatchObject({ status: 0, message: expect.stringContaining("연결하지 못했어요") });
  });

  it("422 는 글자 수 안내", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 422 })));
    await expect(postChat(body)).rejects.toBeInstanceOf(ApiError);
    await expect(postChat(body)).rejects.toThrow("1~300자");
  });

  it("질문을 POST 로 보내고 답을 그대로 돌려줌", async () => {
    const reply = { mode: "rule", answer: "답", conditions: {}, courses: [] };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(reply));
    vi.stubGlobal("fetch", fetchMock);
    expect(await postChat(body)).toEqual(reply);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/chat$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual(body);
  });
});
