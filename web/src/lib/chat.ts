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

// ---- 사용량 제한 (docs/api.md "POST /chat" 사용량 제한) ----

/** 기기 번호 모양 (서버와 같음: 8~64자, 영문·숫자·-) */
export function isDeviceId(v: string | null | undefined): v is string {
  return !!v && /^[A-Za-z0-9-]{8,64}$/.test(v);
}

/** 본인 키 모양 (서버와 같음: 10~200자, 영문·숫자·_-.) — 진짜 키인지는 Gemini 가 판단 */
export function isGeminiKey(v: string): boolean {
  return /^[A-Za-z0-9_\-.]{10,200}$/.test(v.trim());
}

/** 화면에 키를 다 보여 주지 않음: 앞 4자 + 뒤 4자 */
export function maskKey(key: string): string {
  return key.length <= 8 ? "••••" : `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export type ChatUsageView = { free_total: number; free_left: number; ai: "ai" | "rule" };

/** 질문 칸 위 한 줄: 본인 키 → "내 키로 물어봐요", 서버에 AI 가 없으면 "", 그 밖엔 남은 무료 횟수 */
export function usageText(usage: ChatUsageView | null, hasOwnKey: boolean): string {
  if (hasOwnKey) return "내 Gemini 키로 물어봐요";
  if (!usage || usage.ai === "rule") return "";
  return usage.free_left > 0 ? `무료 ${usage.free_left}번 남음 (기기마다 ${usage.free_total}번)` : "무료를 다 썼어요 — 본인 Gemini 키를 넣어 주세요";
}
