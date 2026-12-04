import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, getNearby, getTodayCourses, postChat } from "./api";

const body = { message: "쉬운 코스", history: [] };
const who = { deviceId: "device-0001" };

afterEach(() => vi.unstubAllGlobals());

describe("코치에게 묻기 postChat", () => {
  it("서버가 꺼져 있으면 알아들을 수 있는 오류", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(postChat(body, who)).rejects.toMatchObject({ status: 0, message: expect.stringContaining("연결하지 못했어요") });
  });

  it("422 는 글자 수 안내", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 422 })));
    await expect(postChat(body, who)).rejects.toBeInstanceOf(ApiError);
    await expect(postChat(body, who)).rejects.toThrow("1~300자");
  });

  it("질문을 POST 로 보내고 답을 그대로 돌려줌", async () => {
    const reply = { mode: "rule", answer: "답", conditions: {}, courses: [] };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(reply));
    vi.stubGlobal("fetch", fetchMock);
    expect(await postChat(body, who)).toEqual(reply);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/chat$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual(body);
    expect(init.headers["X-Device-Id"]).toBe("device-0001");
    expect(init.headers["X-Gemini-Key"]).toBeUndefined(); // 본인 키가 없으면 헤더도 없음
  });

  it("본인 키는 X-Gemini-Key 헤더로만", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ mode: "ai", answer: "", conditions: {}, courses: [] }));
    vi.stubGlobal("fetch", fetchMock);
    await postChat(body, { deviceId: "device-0001", ownKey: "AIzaMyKey1234" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(init.headers["X-Gemini-Key"]).toBe("AIzaMyKey1234");
    expect(String(url)).not.toContain("AIza"); // 주소·본문에는 키가 없음
    expect(init.body).not.toContain("AIza");
  });

  it("402 · 429 는 서버 글을 그대로", async () => {
    const detail = "무료 3번을 다 썼어요. 본인 Gemini 키를 넣으면 계속 쓸 수 있어요.";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ detail }, { status: 402 })));
    await expect(postChat(body, who)).rejects.toMatchObject({ status: 402, message: detail });
  });
});

describe("오늘 달리기 좋은 코스 getTodayCourses", () => {
  it("기준 위치를 쿼리로 보내고 답을 그대로", async () => {
    const reply = { level: "good", reason: "날씨가 좋아", now: {}, items: [], source: "날씨" };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(reply));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getTodayCourses(33.4996, 126.5312)).toEqual(reply);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/courses\/today\?lat=33\.4996&lng=126\.5312$/);
  });

  it("날씨를 못 받거나(503) 서버가 꺼져 있으면 null — 카드를 숨김", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 503 })));
    expect(await getTodayCourses(33.5, 126.53)).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect(await getTodayCourses(33.5, 126.53)).toBeNull();
  });
});

describe("출발점 근처 getNearby", () => {
  it("서버가 꺼져 있거나 오류면 null (그 칸만 안내로 바꿈)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    expect(await getNearby(33.37, 126.36)).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    expect(await getNearby(33.37, 126.36)).toBeNull();
  });

  it("위치를 쿼리로 보내고 답을 그대로 돌려줌", async () => {
    const data = { items: [{ kind: "toilet", name: "화장실", lat: 33.37, lng: 126.36, distance_m: 120 }], radius_m: 1000, source: "OSM" };
    const fetchMock = vi.fn().mockResolvedValue(Response.json(data));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getNearby(33.37, 126.36)).toEqual(data);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/nearby\?lat=33\.37&lng=126\.36$/);
  });
});
