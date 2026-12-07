"use client";

// 로그인한 사람의 정보(관리자인지 · 정지됐는지)를 서버에서 받습니다. 로그인 전이면 null.
// 관리자 메뉴를 보일지만 정합니다. 관리자 주소를 막는 일은 서버가 합니다.
import { useEffect, useState } from "react";
import { loadMe } from "@/app/admin/actions";
import type { Me } from "@/lib/types";

type Loaded = { token: string; me: Me | null; error: string };

export function useMe(token: string | null) {
  // 어느 토큰으로 받은 결과인지 함께 기억 → 토큰이 바뀌면 옛 결과를 쓰지 않음(로그아웃·다른 계정)
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    void loadMe(token).then((res) => {
      if (alive) setLoaded({ token, me: res.data ?? null, error: res.error ?? "" });
    });
    return () => {
      alive = false;
    };
  }, [token]);

  const mine = token && loaded?.token === token ? loaded : null;
  return { me: mine?.me ?? null, error: mine?.error ?? "", loading: Boolean(token) && !mine };
}
