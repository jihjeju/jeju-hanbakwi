"use server";

// 코치에게 묻기: 화면(브라우저)이 보내면 Next 서버에서 api 를 불러 답만 돌려줍니다.
// AI(Gemini)는 api 서버만 부릅니다. 본인 키는 브라우저에만 저장돼 있고, 이 요청에만 실어 api 로 넘깁니다(기록하지 않음).
// 서버 액션에서 던진 오류 글은 배포 화면에서 가려지므로 { error } 로 돌려줍니다.
import { ApiError, getChatUsage, postChat } from "@/lib/api";
import type { ChatReply, ChatTurn, ChatUsage } from "@/lib/types";

export type ChatResult =
  | { reply: ChatReply; error?: undefined; status?: undefined }
  | { reply?: undefined; error: string; status: number }; // status: 402 무료 다 씀 · 429 너무 자주 · 0 연결 안 됨

export async function askCoach(p: {
  message: string;
  history: ChatTurn[];
  deviceId: string;
  ownKey?: string;
}): Promise<ChatResult> {
  try {
    return { reply: await postChat({ message: p.message, history: p.history }, { deviceId: p.deviceId, ownKey: p.ownKey }) };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요.",
      status: e instanceof ApiError ? e.status : 0,
    };
  }
}

export async function loadChatUsage(deviceId: string): Promise<ChatUsage | null> {
  return getChatUsage(deviceId);
}
