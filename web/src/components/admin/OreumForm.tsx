"use client";

// 관리자 · 오름 추가 / 수정 입력 칸. 검사는 lib/oreumForm.ts(순수 함수), 보내기는 부모(AdminOreums)가 합니다.
import { useState } from "react";
import { checkOreumForm, formValuesOf, OREUM_KINDS, type OreumFormValues } from "@/lib/oreumForm";
import type { AdminOreum, AdminOreumInput } from "@/lib/types";
import { btnOutline, btnPrimary, card } from "../ui";
import { field } from "./AdminBits";

type Props = {
  editing: AdminOreum | null; // null 이면 새로 추가
  saving: boolean;
  serverError: string; // 서버가 돌려준 안내(422 등)
  onSubmit: (input: AdminOreumInput) => void;
  onCancel: () => void;
};

const LABELS: { key: Exclude<keyof OreumFormValues, "kind">; label: string; hint?: string; need?: boolean; mode?: "decimal" }[] = [
  { key: "name", label: "이름", need: true },
  { key: "name_en", label: "영문 이름" },
  { key: "lat", label: "위도", hint: "33.1~33.6 (예: 33.3663)", need: true, mode: "decimal" },
  { key: "lng", label: "경도", hint: "126.1~127.0 (예: 126.3577)", need: true, mode: "decimal" },
  { key: "ele", label: "해발 높이(m)", mode: "decimal" },
  { key: "image_url", label: "사진 주소", hint: "https:// 로 시작" },
  { key: "image_credit", label: "사진 출처", hint: "저작자 · 라이선스 (예: 홍길동 · CC BY-SA 4.0)" },
  { key: "image_source_url", label: "사진 원본 주소", hint: "https:// 로 시작" },
];

export function OreumForm({ editing, saving, serverError, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<OreumFormValues>(() => formValuesOf(editing));
  const [problem, setProblem] = useState("");
  const set = (key: keyof OreumFormValues, value: string) => setValues((v) => ({ ...v, [key]: value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = checkOreumForm(values);
    if (res.error !== undefined) return setProblem(res.error);
    setProblem("");
    onSubmit(res.input);
  }

  const message = problem || serverError;
  return (
    <form onSubmit={submit} className={`${card} space-y-3 p-4`} aria-label={editing ? "오름 수정" : "오름 추가"} noValidate>
      <h3 className="font-bold">{editing ? `오름 수정 — #${editing.id} ${editing.name}` : "새 오름 추가"}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {LABELS.map(({ key, label, hint, need, mode }) => (
          <label key={key} className="block space-y-1 text-sm">
            <span className="font-semibold">
              {label} {need && <span className="text-hard">*</span>}
            </span>
            <input value={values[key]} onChange={(e) => set(key, e.target.value)} inputMode={mode} placeholder={hint} className={field} />
          </label>
        ))}
        <label className="block space-y-1 text-sm">
          <span className="font-semibold">종류</span>
          <select value={values.kind} onChange={(e) => set("kind", e.target.value)} className={field}>
            {OREUM_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {message && (
        <p role="alert" className="text-sm font-semibold text-hard">
          {message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={btnPrimary}>
          {saving ? "저장하는 중..." : editing ? "고친 칸 저장" : "추가하기"}
        </button>
        <button type="button" onClick={onCancel} className={btnOutline}>
          취소
        </button>
      </div>
    </form>
  );
}
