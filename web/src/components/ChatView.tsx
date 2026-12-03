"use client";

// 러닝 코스 코치 챗봇 화면: 대화 목록 · 예시 질문(빈 상태) · 답 쓰는 중 · 오류(다시 보내기) · 질문 칸.
// 코치 답 아래에는 추천 코스 카드(코스 상세 링크)와 고른 이유를 붙입니다.
import { useEffect, useRef, useState } from "react";
import { Bot, CloudOff, Loader2, RotateCcw, Send } from "lucide-react";
import { useChat } from "@/hooks/useChat";
import { COACH } from "@/lib/brand";
import { CHAT_MAX, conditionLabels, type ChatMessage } from "@/lib/chat";
import { CourseCard } from "./CourseCard";
import { btnOutline, btnPrimary, card, chip } from "./ui";

function BotAnswer({ message }: { message: Extract<ChatMessage, { role: "bot" }> }) {
  const { reply } = message;
  const labels = conditionLabels(reply.conditions);
  return (
    <div className="space-y-3">
      <div className={`${card} space-y-2 p-4`}>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Bot size={16} className="text-primary" aria-hidden="true" />
          <span className="font-bold text-primary">코치</span>
          {reply.mode === "rule" && (
            <span title={COACH.ruleHelp} className="rounded-pill bg-sand px-2 py-0.5 font-semibold text-muted">
              {COACH.ruleBadge}
            </span>
          )}
          {labels.map((l) => (
            <span key={l} className="rounded-pill bg-primary-soft px-2 py-0.5 font-semibold text-primary">
              {l}
            </span>
          ))}
        </div>
        <p className="whitespace-pre-line leading-relaxed">{message.text}</p>
      </div>
      {reply.courses.length > 0 && (
        <ul aria-label="추천 코스" className="space-y-2">
          {reply.courses.map((c) => (
            <li key={c.id} className="space-y-1">
              <CourseCard course={c} />
              {c.reason && <p className="px-2 text-sm text-muted">👉 {c.reason}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ChatView() {
  const { messages, pending, send, retry } = useChat();
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  // 새 줄이 붙으면 맨 아래로 내려 줍니다.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending]);

  function submit(value: string) {
    if (!value.trim() || pending) return;
    send(value);
    setText("");
  }

  return (
    <div className="space-y-4">
      {messages.length === 0 && (
        <section aria-label="예시 질문" className={`${card} space-y-3 p-4`}>
          <p className="text-sm text-muted">이렇게 물어보세요</p>
          <div className="flex flex-wrap gap-2">
            {COACH.examples.map((q) => (
              <button key={q} type="button" className={`${chip(false)} whitespace-normal text-left`} onClick={() => submit(q)}>
                {q}
              </button>
            ))}
          </div>
        </section>
      )}

      <ol aria-label="대화" aria-live="polite" className="space-y-4">
        {messages.map((m, i) => (
          <li key={i}>
            {m.role === "user" && (
              <p className="ml-auto w-fit max-w-[85%] rounded-card bg-primary px-4 py-2.5 text-white">{m.text}</p>
            )}
            {m.role === "bot" && <BotAnswer message={m} />}
            {m.role === "error" && (
              <div role="alert" className={`${card} flex flex-col items-start gap-2 p-4`}>
                <p className="flex items-center gap-2 font-semibold">
                  <CloudOff size={18} className="text-muted" aria-hidden="true" />
                  답을 받지 못했어요
                </p>
                <p className="text-sm text-muted">{m.text}</p>
                <button type="button" className={btnOutline} onClick={() => retry(m.retry)} disabled={pending}>
                  <RotateCcw size={16} aria-hidden="true" />
                  다시 보내기
                </button>
              </div>
            )}
          </li>
        ))}
        {pending && (
          <li role="status" className="flex items-center gap-2 text-muted">
            <Loader2 className="animate-spin" size={18} aria-hidden="true" />
            코치가 코스를 고르는 중이에요...
          </li>
        )}
      </ol>
      <div ref={endRef} />

      <form
        className="sticky bottom-0 flex gap-2 border-t border-line bg-sand py-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          코치에게 질문
        </label>
        <input
          id="chat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={CHAT_MAX}
          placeholder={COACH.placeholder}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-pill border border-line bg-surface px-4 py-2.5 text-sm outline-none focus:border-primary"
        />
        <button type="submit" className={btnPrimary} disabled={pending || !text.trim()} aria-label="보내기">
          <Send size={16} aria-hidden="true" />
          <span className="hidden sm:inline">보내기</span>
        </button>
      </form>
    </div>
  );
}
