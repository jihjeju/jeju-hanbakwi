"use server";

// 코치에게 묻기: 화면(브라우저)이 보내면 Next 서버에서 api 를 불러 답만 돌려줍니다.
// AI(Gemini)는 api 서버만 부릅니다. 화면에는 키가 없습니다.
// 서버 액션에서 던진 오류 글은 배포 화면에서 가려지므로 { error } 로 돌려줍니다.
import { postChat } from "@/lib/api";
import type { ChatReply, ChatTurn } from "@/lib/types";

export type ChatResult = { reply: ChatReply; error?: undefined } | { reply?: undefined; error: string };

export async function askCoach(p: { message: string; history: ChatTurn[]; lat?: number; lng?: number }): Promise<ChatResult> {
  try {
    return { reply: await postChat(p) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요." };
  }
}
