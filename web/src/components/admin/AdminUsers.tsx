"use client";

// 관리자 · 사용자 탭: 가입한 사람 목록(이메일 검색 · 더 보기) + 이용 정지 / 해제.
// 지우기 대신 정지: 정지된 사람은 코스 후기를 쓰거나 고치지 못하고, 해제하면 다시 됩니다.
import { useCallback, useState } from "react";
import { loadAdminUsers, setUserSuspended } from "@/app/admin/actions";
import { useCursorList } from "@/hooks/useCursorList";
import { reviewDate } from "@/lib/review";
import type { AdminUser } from "@/lib/types";
import { card } from "../ui";
import { Badge, ListFooter, SearchForm } from "./AdminBits";

const userId = (u: AdminUser) => u.id;

export function AdminUsers({ token, myId }: { token: string; myId: string }) {
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [busyId, setBusyId] = useState("");
  const load = useCallback((cursor: string | null) => loadAdminUsers(token, q, cursor), [token, q]);
  const list = useCursorList<AdminUser>(`q=${q}`, load, userId);

  async function toggle(u: AdminUser) {
    const next = !u.suspended;
    if (next && !window.confirm(`${u.email ?? "이 사용자"} 님을 이용 정지할까요?\n정지하면 코스 후기를 쓰거나 고치지 못해요. (언제든 해제할 수 있어요)`)) return;
    setBusyId(u.id);
    const res = await setUserSuspended(token, u.id, next);
    setBusyId("");
    if (res.error !== undefined) return setNote(res.error);
    list.replace(res.data);
    setNote(`${res.data.email ?? "사용자"} — ${next ? "이용 정지했어요." : "정지를 해제했어요."}`);
  }

  return (
    <section className="space-y-3" aria-label="사용자 관리">
      <SearchForm placeholder="이메일 일부로 찾기" onSearch={setQ} />
      {note && <p role="status" className="text-sm text-primary">{note}</p>}
      {/* 표 대신 줄 카드: 휴대폰 폭에서도 가로로 넘치지 않게 */}
      <ul className="space-y-2">
        {list.items.map((u) => {
          const self = u.id === myId;
          return (
            <li key={u.id} className={`${card} flex flex-wrap items-center gap-x-3 gap-y-2 p-3`}>
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate font-semibold">
                  {u.email ?? "(이메일 없음)"} {self && <span className="text-xs text-primary">· 나</span>}
                </p>
                <p className="text-xs text-muted">
                  가입 {reviewDate(u.created_at)} · 후기 {u.review_count}개
                </p>
              </div>
              <Badge tone={u.suspended ? "warn" : "ok"}>{u.suspended ? "이용 정지" : "이용 중"}</Badge>
              <button
                type="button"
                onClick={() => void toggle(u)}
                disabled={busyId === u.id || (self && !u.suspended)}
                title={self ? "자기 자신은 정지할 수 없어요." : undefined}
                className="rounded-pill border border-line px-3 py-1.5 text-sm font-semibold hover:bg-sand disabled:cursor-not-allowed disabled:opacity-50"
              >
                {u.suspended ? "정지 해제" : "이용 정지"}
              </button>
            </li>
          );
        })}
      </ul>
      <ListFooter
        count={list.items.length}
        started={list.started}
        loading={list.loading}
        error={list.error}
        hasMore={list.hasMore}
        emptyText={q ? `"${q}" 이(가) 들어간 이메일이 없어요.` : "아직 가입한 사람이 없어요."}
        onMore={list.loadMore}
        onRetry={list.retry}
      />
    </section>
  );
}
