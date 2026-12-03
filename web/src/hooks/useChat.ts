"use client";

// 코치 챗봇 상태: 대화 목록 · 보내는 중 · 기기 번호 · 본인 키 · 남은 무료 횟수.
// 대화는 이 화면에만 있고 서버에 저장하지 않습니다(새로 고치면 사라짐).
// 기기 번호와 본인 키는 이 브라우저(localStorage)에만 둡니다. 저장이 막혀도(사생활 보호 창 등) 이 탭 안에서는 씁니다.
// 보내기는 서버 액션(app/chat/actions.ts)으로 api 를 부릅니다.
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { askCoach, loadChatUsage } from "@/app/chat/actions";
import { cleanMessage, isDeviceId, recentHistory, type ChatMessage, type ChatUsageView } from "@/lib/chat";

const DEVICE_KEY = "jeju-oreum:chat-device";
const OWN_KEY = "jeju-oreum:gemini-key";
const memory: Record<string, string> = {};

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? memory[key] ?? null;
  } catch {
    return memory[key] ?? null;
  }
}

const EVENT = "jeju-oreum:chat-key";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function write(key: string, value: string | null) {
  if (value === null) delete memory[key];
  else memory[key] = value;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // 저장이 막혀도 이 탭 안에서는 memory 로 씀
  }
  window.dispatchEvent(new Event(EVENT));
}

/** 처음 한 번 만든 기기 번호를 계속 씀 (로그인 대신 무료 횟수를 셀 때) */
function deviceId(): string {
  const saved = read(DEVICE_KEY);
  if (isDeviceId(saved)) return saved;
  const made = crypto.randomUUID();
  write(DEVICE_KEY, made);
  return made;
}

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, startTransition] = useTransition();
  // 본인 Gemini 키 (이 브라우저에만). 서버에서 그릴 때는 ""
  const ownKey = useSyncExternalStore(subscribe, () => read(OWN_KEY) ?? "", () => "");
  const [usage, setUsage] = useState<ChatUsageView | null>(null);

  // 남은 무료 횟수는 브라우저에서만 만들 수 있는 기기 번호로 묻습니다.
  useEffect(() => {
    void loadChatUsage(deviceId()).then(setUsage);
  }, []);

  /** 본인 키 저장(빈 글이면 지우기) */
  function saveKey(key: string) {
    write(OWN_KEY, key.trim() || null);
  }

  // 무료를 다 쓰고 본인 키가 없으면 키 칸을 열어 둠
  const needKey = !ownKey && usage?.ai === "ai" && usage.free_left <= 0;

  /** base(앞선 대화) 뒤에 질문을 붙여 보냄. 실패하면 오류 줄(다시 보내기 버튼)을 붙입니다. */
  function ask(message: string, base: ChatMessage[]) {
    setMessages([...base, { role: "user", text: message }]);
    startTransition(async () => {
      const res = await askCoach({ message, history: recentHistory(base), deviceId: deviceId(), ownKey: ownKey || undefined });
      if (res.error !== undefined) {
        if (res.status === 402) setUsage((u) => ({ free_total: u?.free_total ?? 3, free_left: 0, ai: "ai" }));
        setMessages((now) => [...now, { role: "error", text: res.error, retry: message }]);
        return;
      }
      const u = res.reply.usage;
      if (u) setUsage((old) => ({ free_total: u.free_total, free_left: u.free_left, ai: old?.ai ?? "ai" }));
      setMessages((now) => [...now, { role: "bot", text: res.reply.answer, reply: res.reply }]);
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

  return { messages, pending, send, retry, clear: () => setMessages([]), ownKey, saveKey, usage, needKey };
}
