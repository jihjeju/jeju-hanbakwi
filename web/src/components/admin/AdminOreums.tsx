"use client";

// 관리자 · 오름 탭: 목록(이름 검색 · 보이는/숨긴 거르기 · 더 보기) + 추가 · 수정 · 숨김 / 다시 보이기.
// 지우기 대신 숨김: 오름을 지우면 그 오름을 지나는 코스와 도장 기록이 어긋나서, 되돌릴 수 있는 숨김을 씁니다.
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { createOreum, loadAdminOreums, updateOreum } from "@/app/admin/actions";
import { useCursorList } from "@/hooks/useCursorList";
import { changedFields } from "@/lib/oreumForm";
import type { AdminOreum, AdminOreumInput } from "@/lib/types";
import { btnPrimary, card, chip } from "../ui";
import { Badge, ListFooter, SearchForm } from "./AdminBits";
import { OreumForm } from "./OreumForm";

const oreumId = (o: AdminOreum) => o.id;
const FILTERS: { value: boolean | null; label: string }[] = [
  { value: null, label: "전체" },
  { value: false, label: "보이는 오름" },
  { value: true, label: "숨긴 오름" },
];

export function AdminOreums({ token }: { token: string }) {
  const [q, setQ] = useState("");
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [form, setForm] = useState<{ editing: AdminOreum | null } | null>(null); // null 이면 입력 칸 닫힘
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const [note, setNote] = useState("");
  const load = useCallback((cursor: string | null) => loadAdminOreums(token, q, hidden, cursor), [token, q, hidden]);
  const list = useCursorList<AdminOreum>(`q=${q}&hidden=${hidden}`, load, oreumId);

  function open(editing: AdminOreum | null) {
    setServerError("");
    setForm({ editing });
  }

  async function save(input: AdminOreumInput) {
    const editing = form?.editing ?? null;
    const body = editing ? changedFields(editing, input) : input;
    if (editing && Object.keys(body).length === 0) return setServerError("바뀐 칸이 없어요.");
    setSaving(true);
    const res = editing ? await updateOreum(token, editing.id, body) : await createOreum(token, body);
    setSaving(false);
    if (res.error !== undefined) return setServerError(res.error);
    setForm(null);
    if (editing) list.replace(res.data);
    else list.reload(); // 새 오름은 번호가 가장 커서 목록 끝에 붙음 → 처음부터 다시 받음
    setNote(`#${res.data.id} ${res.data.name} — ${editing ? "고쳤어요." : "추가했어요."}`);
  }

  async function toggleHidden(o: AdminOreum) {
    const next = !o.hidden;
    if (next && !window.confirm(`${o.name} 을(를) 숨길까요?\n숨기면 오름 목록 · 상세 · 도장 지도에서 안 보여요. (언제든 다시 보이게 할 수 있어요)`)) return;
    const res = await updateOreum(token, o.id, { hidden: next });
    if (res.error !== undefined) return setNote(res.error);
    list.replace(res.data);
    setNote(`${o.name} — ${next ? "숨겼어요." : "다시 보이게 했어요."}`);
  }

  return (
    <section className="space-y-3" aria-label="오름 관리">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 basis-64">
          <SearchForm placeholder="오름 이름 일부로 찾기" onSearch={setQ} />
        </div>
        <button type="button" onClick={() => open(null)} className={btnPrimary}>
          <Plus size={16} aria-hidden="true" /> 오름 추가
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="숨김 거르기">
        {FILTERS.map((f) => (
          <button key={String(f.value)} type="button" onClick={() => setHidden(f.value)} aria-pressed={hidden === f.value} className={chip(hidden === f.value)}>
            {f.label}
          </button>
        ))}
      </div>
      {form && (
        <OreumForm
          key={form.editing?.id ?? "new"}
          editing={form.editing}
          saving={saving}
          serverError={serverError}
          onSubmit={(input) => void save(input)}
          onCancel={() => setForm(null)}
        />
      )}
      {note && <p role="status" className="text-sm text-primary">{note}</p>}
      <ul className="space-y-2">
        {list.items.map((o) => (
          <li key={o.id} className={`${card} flex flex-wrap items-center gap-x-3 gap-y-2 p-3 ${o.hidden ? "opacity-70" : ""}`}>
            <div className="min-w-0 flex-1 basis-56">
              <p className="truncate font-semibold">
                <span className="mr-1 text-xs text-muted">#{o.id}</span>
                {o.name}
                {o.name_en && <span className="ml-1 text-xs font-normal text-muted">{o.name_en}</span>}
              </p>
              <p className="text-xs text-muted">
                {o.lat.toFixed(4)}, {o.lng.toFixed(4)} · {o.ele != null ? `${o.ele}m` : "높이 모름"} · {o.image_url ? "사진 있음" : "사진 없음"}
              </p>
            </div>
            <div className="flex gap-1">
              {o.source === "admin" && <Badge tone="muted">직접 추가</Badge>}
              <Badge tone={o.hidden ? "warn" : "ok"}>{o.hidden ? "숨김" : "보임"}</Badge>
            </div>
            <div className="flex gap-1">
              <button type="button" onClick={() => open(o)} className="inline-flex items-center gap-1 rounded-pill border border-line px-3 py-1.5 text-sm font-semibold hover:bg-sand">
                <Pencil size={14} aria-hidden="true" /> 수정
              </button>
              <button type="button" onClick={() => void toggleHidden(o)} className="inline-flex items-center gap-1 rounded-pill border border-line px-3 py-1.5 text-sm font-semibold hover:bg-sand">
                {o.hidden ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                {o.hidden ? "다시 보이기" : "숨기기"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <ListFooter
        count={list.items.length}
        started={list.started}
        loading={list.loading}
        error={list.error}
        hasMore={list.hasMore}
        emptyText={q ? `"${q}" 이(가) 들어간 오름이 없어요.` : "조건에 맞는 오름이 없어요."}
        onMore={list.loadMore}
        onRetry={list.retry}
      />
    </section>
  );
}
