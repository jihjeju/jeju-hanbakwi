// 러닝 코스 코치 챗봇 계산 (순수 함수 — 화면 없이 테스트합니다).
import type { ChatConditions, ChatReply, ChatTurn } from "./types";

export const CHAT_HISTORY = 6; // 서버에 보내는 앞선 대화 수 (서버도 최근 6개만 씀)
export const CHAT_MAX = 300; // 질문 글자 수 한도 (서버와 같음)

/** 화면의 대화 한 줄. 코치 답에는 서버 답(추천 코스 등)이 붙고, 오류 줄은 다시 보낼 질문을 기억합니다. */
export type ChatMessage =
  | { role: "user"; text: string }
  | { role: "bot"; text: string; reply: ChatReply }
  | { role: "error"; text: string; retry: string };

/** 서버에 보낼 앞선 대화: 오류 줄은 빼고 최근 CHAT_HISTORY 개만 */
export function recentHistory(messages: ChatMessage[]): ChatTurn[] {
  return messages
    .filter((m): m is Exclude<ChatMessage, { role: "error" }> => m.role !== "error")
    .slice(-CHAT_HISTORY)
    .map((m) => ({ role: m.role, text: m.text.slice(0, 600) }));
}

/** 보낼 질문 다듬기: 앞뒤 빈칸을 빼고 한도까지. 빈 질문이면 "" */
export function cleanMessage(text: string): string {
  return text.trim().slice(0, CHAT_MAX);
}

const BAND_LABEL: Record<string, string> = { "0-3": "3km 미만", "3-5": "3~5km", "5-10": "5~10km", "10-": "10km 이상" };

/** 서버가 읽어 낸 조건 → 답 위에 보여 줄 칩 글 (모르는 칸은 뺌) */
export function conditionLabels(c: ChatConditions): string[] {
  return [
    c.keyword,
    c.area,
    c.difficulty,
    BAND_LABEL[c.band] ?? "",
    c.max_minutes ? `${c.max_minutes}분 안` : "",
  ].filter(Boolean);
}
