"use client";

// 관리자 화면: 사용자 탭(이용 정지 / 해제) · 오름 탭(추가 · 수정 · 숨김).
// 로그인 → 서버가 관리자인지 확인(GET /me 의 is_admin) → 탭. 화면이 숨겨도 막는 일은 서버가 합니다(관리자 아니면 403).
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { AdminOreums } from "@/components/admin/AdminOreums";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { useAuth } from "@/components/AuthProvider";
import { Empty, Loading } from "@/components/States";
import { btnOutline, btnPrimary, card, chip } from "@/components/ui";
import { useMe } from "@/hooks/useMe";
import { ADMIN as T } from "@/lib/brand";

type Tab = "users" | "oreums";

export default function AdminPage() {
  const auth = useAuth();
  const { me, error, loading } = useMe(auth.token);
  const [tab, setTab] = useState<Tab>("users");

  if (auth.loading || (auth.token && loading && !me)) return <Loading />;

  if (!auth.token) {
    return (
      <div className={`${card} mx-auto max-w-md space-y-3 p-6 text-center`}>
        <ShieldCheck size={32} className="mx-auto text-primary" aria-hidden="true" />
        <h1 className="text-xl font-extrabold">{T.title}</h1>
        <p className="text-sm text-muted">{T.loginHint}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {auth.configured && (
            <button type="button" onClick={() => void auth.signInWithGoogle()} className={btnPrimary}>
              구글로 로그인
            </button>
          )}
          {auth.canDevLogin && (
            <button type="button" onClick={auth.devSignIn} className={btnOutline}>
              로컬 테스트 로그인
            </button>
          )}
        </div>
      </div>
    );
  }

  if (error) return <Empty title="내 정보를 불러오지 못했어요" hint={error} />;
  if (!me?.is_admin) return <Empty icon={ShieldCheck} title={T.notAdmin} hint={T.notAdminHint} />;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-extrabold">{T.title}</h1>
        <span className="truncate text-sm text-muted">{me.email}</span>
        <button type="button" onClick={() => void auth.signOut()} className="ml-auto text-xs text-muted underline">
          로그아웃
        </button>
      </header>
      <p className="text-sm text-muted">{T.intro}</p>
      <div role="tablist" aria-label="관리 대상" className="flex gap-2">
        {(["users", "oreums"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={chip(tab === t)}>
            {t === "users" ? "사용자" : "오름"}
          </button>
        ))}
      </div>
      {tab === "users" ? <AdminUsers token={auth.token} myId={me.id} /> : <AdminOreums token={auth.token} />}
    </div>
  );
}
