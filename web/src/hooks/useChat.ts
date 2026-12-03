"use client";

// 코치 챗봇 상태: 대화 목록 · 보내는 중. 대화는 이 화면에만 있고 서버에 저장하지 않습니다(새로 고치면 사라짐).
// 보내기는 서버 액션(app/chat/actions.ts)으로 api 를 부릅니다.
import { useState, useTransition } from "react";
import { askCoach } from "@/app/chat/actions";
import { cleanMessage, recentHistory, type ChatMessage } from "@/lib/chat";

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, startTransition] = useTransition();

  /** base(앞선 대화) 뒤에 질문을 붙여 보냄. 실패하면 오류 줄(다시 보내기 버튼)을 붙입니다. */
  function ask(message: string, base: ChatMessage[]) {
    setMessages([...base, { role: "user", text: message }]);
    startTransition(async () => {
      const res = await askCoach({ message, history: recentHistory(base) });
      setMessages((now) => [
        ...now,
        res.error !== undefined
          ? { role: "error", text: res.error, retry: message }
          : { role: "bot", text: res.reply.answer, reply: res.reply },
      ]);
    });
  }

  /** 질문 보내기. 앞선 오류 줄은 지웁니다. */
  function send(text: string) {
    const message = cleanMessage(text);
    if (!message || pending) return;
    ask(message, messages.filter((m) => m.role !== "error"));
  }

  /** 오류 줄의 "다시 보내기": 실패한 질문 줄과 오류 줄을 빼고 같은 질문을 다시 보냄 */
  function retry(message: string) {
    if (pending) return;
    const rest = messages.filter((m) => m.role !== "error");
    const last = rest.at(-1);
    ask(message, last?.role === "user" && last.text === message ? rest.slice(0, -1) : rest);
  }

  return { messages, pending, send, retry, clear: () => setMessages([]) };
}
