import { describe, expect, it } from "vitest";
import { CHAT_HISTORY, cleanMessage, conditionLabels, recentHistory, type ChatMessage } from "./chat";
import type { ChatReply } from "./types";

const reply: ChatReply = {
  mode: "rule",
  answer: "답",
  conditions: { band: "", difficulty: "", area: "", max_minutes: null, keyword: "" },
  courses: [],
};

describe("앞선 대화", () => {
  it("오류 줄은 빼고 최근 6개만, 역할은 user · bot", () => {
    const messages: ChatMessage[] = [];
    for (let i = 0; i < 5; i++) {
      messages.push({ role: "user", text: `질문${i}` }, { role: "bot", text: `답${i}`, reply });
    }
    messages.push({ role: "error", text: "연결 안 됨", retry: "질문5" });
    const history = recentHistory(messages);
    expect(history).toHaveLength(CHAT_HISTORY);
    expect(history[0]).toEqual({ role: "user", text: "질문2" });
    expect(history.at(-1)).toEqual({ role: "bot", text: "답4" });
  });

  it("대화가 없으면 빈 목록", () => {
    expect(recentHistory([])).toEqual([]);
  });
});

describe("질문 다듬기", () => {
  it("앞뒤 빈칸을 빼고 300자까지", () => {
    expect(cleanMessage("  쉬운 코스  ")).toBe("쉬운 코스");
    expect(cleanMessage("   ")).toBe("");
    expect(cleanMessage("가".repeat(400))).toHaveLength(300);
  });
});

describe("조건 칩", () => {
  it("읽어 낸 조건만 순서대로", () => {
    expect(
      conditionLabels({ band: "10-", difficulty: "어려움", area: "서귀포시", max_minutes: 60, keyword: "고근산" }),
    ).toEqual(["고근산", "서귀포시", "어려움", "10km 이상", "60분 안"]);
    expect(conditionLabels(reply.conditions)).toEqual([]);
  });
});
