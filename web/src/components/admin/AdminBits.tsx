// 관리자 화면 두 탭이 함께 쓰는 작은 조각: 검색 칸 · 상태 배지 · 목록 아래(불러오는 중 · 결과 없음 · 오류 · 더 보기).
import { ChevronDown, CloudOff, Search, SearchX } from "lucide-react";
import { useState, type ReactNode } from "react";
import { RunnerLoader } from "../RunnerLoader";
import { btnOutline } from "../ui";

export const field = "w-full min-w-0 rounded-pill border border-line bg-surface px-4 py-2 text-sm";

/** 검색 칸: 엔터나 "찾기"를 눌러야 찾음(글자마다 서버를 부르지 않게) */
export function SearchForm({ placeholder, onSearch }: { placeholder: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(text.trim());
      }}
    >
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={field} />
      <button type="submit" className={`${btnOutline} shrink-0 whitespace-nowrap`}>
        <Search size={16} aria-hidden="true" /> 찾기
      </button>
    </form>
  );
}

export function Badge({ tone, children }: { tone: "ok" | "warn" | "muted"; children: ReactNode }) {
  const color = { ok: "bg-primary-soft text-primary", warn: "bg-hard/10 text-hard", muted: "border border-line bg-sand text-muted" }[tone];
  return <span className={`inline-flex shrink-0 items-center rounded-pill px-2 py-0.5 text-xs font-semibold ${color}`}>{children}</span>;
}

/** 목록 아래: 오류(+다시 시도) · 처음 불러오는 중 · 결과 없음 · 더 보기 */
export function ListFooter(props: {
  count: number;
  started: boolean;
  loading: boolean;
  error: string;
  hasMore: boolean;
  emptyText: string;
  onMore: () => void;
  onRetry: () => void;
}) {
  if (props.error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-2 py-8 text-center">
        <CloudOff size={28} className="text-muted" aria-hidden="true" />
        <p className="font-semibold">목록을 불러오지 못했어요</p>
        <p className="text-sm text-muted">{props.error}</p>
        <button type="button" onClick={props.onRetry} className={btnOutline}>
          다시 시도
        </button>
      </div>
    );
  }
  if (props.loading && props.count === 0) {
    return (
      <div role="status" className="flex flex-col items-center gap-2 py-10 text-muted">
        <RunnerLoader />
        불러오는 중이에요...
      </div>
    );
  }
  if (props.started && props.count === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-center text-muted">
        <SearchX size={28} aria-hidden="true" />
        <p className="font-semibold text-ink">{props.emptyText}</p>
      </div>
    );
  }
  if (!props.hasMore && !props.loading) return null;
  return (
    <div className="flex justify-center pt-2">
      {/* 받는 중에는 눌러지지 않게(빠르게 두 번 눌러도 한 번만 받음) */}
      <button type="button" onClick={props.onMore} disabled={props.loading} className={btnOutline}>
        <ChevronDown size={16} aria-hidden="true" />
        {props.loading ? "불러오는 중..." : "더 보기"}
      </button>
    </div>
  );
}
