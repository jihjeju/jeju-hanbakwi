// 내 코스 맨 위 "완주 도전": 완주한 코스로 받은 배지와 다음 목표까지 남은 양을 보여 줍니다(계산은 lib/challenge.ts).
// 받은 배지는 지도 왕관과 같은 노랑으로, 아직인 배지는 진행 막대로 — 다음에 어느 코스를 달릴지 고르는 데 쓰라고.
import { ChevronDown, Crown } from "lucide-react";
import { challenges, doneCount } from "@/lib/challenge";
import type { CourseSummary } from "@/lib/types";
import { card } from "./ui";

export function Challenges({ ran }: { ran: CourseSummary[] }) {
  const list = challenges(ran);
  return (
    <section aria-label="완주 도전">
      {/* 배지 9칸은 접어 두고 "n / 9개 받음" 한 줄만: 누르면 펼침 (details 라 키보드·화면 읽기도 그대로) */}
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-bold [&::-webkit-details-marker]:hidden">
          <Crown size={18} className="text-normal" aria-hidden="true" />
          <h2>완주 도전</h2>
          <span className="text-sm font-normal text-muted">
            {doneCount(list)} / {list.length}개 받음
          </span>
          <ChevronDown size={18} className="ml-auto text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {list.map((c) => (
            <li key={c.key} className={`${card} p-3 ${c.done ? "border-crown bg-primary-soft" : ""}`}>
              <p className="flex items-center gap-1 text-sm font-bold">
                <Crown
                  size={15}
                  aria-label={c.done ? "받음" : "아직"}
                  className={c.done ? "text-crown" : "text-line"}
                  fill={c.done ? "currentColor" : "none"}
                />
                {c.title}
              </p>
              <p className="mt-0.5 text-xs text-muted">{c.hint}</p>
              {/* 진행 막대: 화면 읽기 프로그램에는 progressbar 로 숫자를 알려 줌 */}
              <div
                role="progressbar"
                aria-label={`${c.title} 진행`}
                aria-valuemin={0}
                aria-valuemax={c.goal}
                aria-valuenow={c.now}
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"
              >
                <div className={`h-full rounded-full ${c.done ? "bg-crown" : "bg-primary"}`} style={{ width: `${(c.now / c.goal) * 100}%` }} />
              </div>
              <p className="mt-1 text-right text-xs tabular-nums text-muted">
                {c.now.toLocaleString("ko-KR")} / {c.goal.toLocaleString("ko-KR")}
                {c.unit}
              </p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
