"use client";

// 러닝 코스 코치 챗봇 화면: 대화 목록 · 예시 질문(빈 상태) · 답 쓰는 중 · 오류(다시 보내기) · 질문 칸.
// 코치 답 아래에는 추천 코스 카드(코스 상세 링크)와 고른 이유를 붙입니다.
import { useEffect, useRef, useState } from "react";
import { Bot, CloudOff, KeyRound, Loader2, RotateCcw, Send } from "lucide-react";
import { useChat } from "@/hooks/useChat";
import { COACH } from "@/lib/brand";
import { CHAT_MAX, conditionLabels, isGeminiKey, maskKey, usageText, type ChatMessage } from "@/lib/chat";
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
        {reply.notice && <p className="text-sm font-semibold text-hard">{reply.notice}</p>}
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

/** 본인 Gemini 키 칸: 키는 이 브라우저에만 저장, 화면에는 앞·뒤 4자만 */
function KeyPanel({ ownKey, saveKey, open }: { ownKey: string; saveKey: (k: string) => void; open: boolean }) {
  const [draft, setDraft] = useState("");
  const [showLine, setShowLine] = useState(false); // 작은 열쇠 단추를 눌러 "고급" 줄을 꺼냈는지
  const bad = draft.trim() !== "" && !isGeminiKey(draft);
  // 키가 필요 없을 때는 "고급" 줄도 가리고 열쇠 단추만 — 누르면 줄이 나옴
  if (!open && !ownKey && !showLine) {
    return (
      <button
        type="button"
        onClick={() => setShowLine(true)}
        aria-label={COACH.keyButton}
        title={COACH.keyButton}
        className="flex size-11 items-center justify-center rounded-pill text-muted hover:bg-primary-soft hover:text-primary"
      >
        <KeyRound size={16} aria-hidden="true" />
      </button>
    );
  }
  return (
    // 키가 필요 없을 때(무료가 남고 키도 없음)는 카드 대신 작은 "고급" 줄로: 일반 사용자는 Gemini 키가 뭔지 몰라서
    <details open={open || undefined} className={open || ownKey ? `${card} p-4 text-sm` : "group px-1 text-sm"}>
      <summary className={`flex min-h-11 cursor-pointer items-center gap-2 ${open || ownKey ? "font-semibold" : "text-xs text-muted"}`}>
        {open || ownKey ? (
          <KeyRound size={16} className="text-primary" aria-hidden="true" />
        ) : (
          // 작은 줄에서는 열쇠를 한 번 더 누르면 줄을 다시 가림 (줄 펼치기는 막음)
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              setShowLine(false);
            }}
            aria-label={COACH.keyHide}
            title={COACH.keyHide}
            className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-pill hover:bg-primary-soft hover:text-primary"
          >
            <KeyRound size={16} aria-hidden="true" />
          </button>
        )}
        {ownKey ? `내 Gemini 키 쓰는 중 (${maskKey(ownKey)})` : open ? "내 Gemini 키 넣기" : COACH.keyAdvanced}
      </summary>
      <div className="mt-3 space-y-2">
        <p className="text-muted">
          무료 3번을 다 쓰면 본인 키로 계속 물어볼 수 있어요. 키는 <b>이 브라우저에만</b> 저장되고, 질문할 때만 서버로 보내며 서버에는
          저장하지 않아요. 키는 Google AI Studio 에서 만들 수 있어요.
        </p>
        {ownKey ? (
          <button type="button" className={btnOutline} onClick={() => saveKey("")}>
            키 지우기
          </button>
        ) : (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!isGeminiKey(draft)) return;
              saveKey(draft);
              setDraft("");
            }}
          >
            <label htmlFor="gemini-key" className="sr-only">
              Gemini 키
            </label>
            <input
              id="gemini-key"
              type="password"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="AIza…"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-pill border border-line bg-surface px-4 py-2 outline-none focus:border-primary"
            />
            <button type="submit" className={btnPrimary} disabled={!draft.trim() || bad}>
              저장
            </button>
          </form>
        )}
        {bad && <p className="text-hard">키 모양이 아니에요. 다시 확인해 주세요.</p>}
      </div>
    </details>
  );
}

export function ChatView() {
  const { messages, pending, send, retry, ownKey, saveKey, usage, needKey } = useChat();
  const status = usageText(usage, ownKey !== "");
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

      <KeyPanel ownKey={ownKey} saveKey={saveKey} open={needKey} />

      <form
        className="sticky bottom-[var(--bottom-nav)] flex flex-wrap gap-2 border-t border-line bg-sand py-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
      >
        {status && (
          <p role="status" className="w-full text-xs text-muted">
            {status}
          </p>
        )}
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
