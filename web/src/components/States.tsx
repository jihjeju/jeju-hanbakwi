// 로딩 · 빈 결과 · 오류 — 모든 화면이 같은 모양으로 상태를 보여 주도록 모았습니다.
import Link from "next/link";
import { CloudOff, Loader2, SearchX, type LucideIcon } from "lucide-react";
import { btnOutline } from "./ui";

export function Loading({ text = "불러오는 중이에요..." }: { text?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-muted">
      <Loader2 className="animate-spin" size={20} aria-hidden="true" />
      {text}
    </div>
  );
}

/** icon: 상황에 맞는 그림. 기본(돋보기+X)은 "찾았는데 없음"에만 — 즐겨찾기·아트런 첫 화면에 쓰면 오류처럼 보여서 */
export function Empty({ title, hint, icon: Icon = SearchX }: { title: string; hint?: string; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-center">
      <Icon size={32} className="text-muted" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** 서버가 꺼져 있거나 응답이 이상할 때. 화면 전체가 멈추지 않고 이 안내만 보여 줍니다. */
export function ErrorState({ message, retryHref }: { message: string; retryHref: string }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
      <CloudOff size={32} className="text-muted" aria-hidden="true" />
      <p className="font-semibold">코스를 불러오지 못했어요</p>
      <p className="text-sm text-muted">{message}</p>
      <Link href={retryHref} className={btnOutline}>
        다시 시도
      </Link>
    </div>
  );
}
