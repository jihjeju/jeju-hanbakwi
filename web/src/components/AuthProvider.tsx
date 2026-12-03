"use client";

// 로그인 상태(토큰·이메일)를 앱 전체에 나눠 주고 구글 로그인·로그아웃을 실행하는 React context 입니다.
// 보여 주기만 하는 컴포넌트가 아니라 "기능이 본질"인 예외입니다(Supabase 호출은 로그인에만 씁니다).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { devLoginToken, getSupabase, supabaseConfigured } from "@/lib/supabase";

type AuthState = {
  loading: boolean; // 처음 세션을 확인하는 중
  configured: boolean; // Supabase 설정이 있는지 (없으면 로그인 버튼 대신 안내)
  canDevLogin: boolean; // 로컬 연습 DB 의 가짜 로그인을 쓸 수 있는지 (npm run dev 전용)
  email: string | null;
  token: string | null; // API 요청의 Authorization: Bearer 에 넣을 토큰. 로그인 전이면 null
  signInWithGoogle: () => Promise<void>; // 로그인 뒤 지금 보던 주소로 돌아옴(Supabase Redirect URLs 에 사이트 주소 등록 필요)
  devSignIn: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  // 설정이 없으면 확인할 세션도 없으므로 처음부터 loading=false
  const [loading, setLoading] = useState(supabaseConfigured);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    // 처음 열 때의 세션(구글에서 돌아온 직후 주소의 토큰도 여기서 처리됩니다)
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    // 로그인·로그아웃·토큰 갱신이 일어날 때마다 알려 줍니다.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.href },
    });
  }, []);

  const devSignIn = useCallback(() => setDevToken(devLoginToken || null), []);

  const signOut = useCallback(async () => {
    setDevToken(null);
    const supabase = getSupabase();
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    // Supabase 에 닿지 못하면 이 기기에 저장된 로그인만이라도 지웁니다(로그아웃을 눌렀는데 그대로인 일이 없게).
    if (error) await supabase.auth.signOut({ scope: "local" });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      configured: supabaseConfigured,
      canDevLogin: Boolean(devLoginToken),
      email: devToken ? "로컬 테스트 사용자" : (session?.user.email ?? null),
      token: devToken ?? session?.access_token ?? null,
      signInWithGoogle,
      devSignIn,
      signOut,
    }),
    [loading, session, devToken, signInWithGoogle, devSignIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth 는 AuthProvider 안에서만 쓸 수 있어요.");
  return value;
}
