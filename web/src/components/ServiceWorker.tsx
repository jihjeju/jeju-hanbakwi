"use client";

// 서비스 워커(public/sw.js) 등록: 인터넷이 끊겼을 때 "인터넷이 연결되지 않았어요" 화면을 보여 주고, 홈 화면 설치 조건을 채웁니다.
// 개발 서버(npm run dev)에서는 등록하지 않습니다. 고친 코드 대신 저장해 둔 파일이 보이는 혼란을 막으려고요.
import { useEffect } from "react";

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // 등록에 실패해도 사이트는 평소처럼 쓸 수 있으니 조용히 넘어감
    });
  }, []);
  return null;
}
