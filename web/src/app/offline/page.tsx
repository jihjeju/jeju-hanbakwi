// 인터넷이 끊겼을 때 서비스 워커(public/sw.js)가 대신 보여 주는 화면.
// 서비스 워커가 미리 받아 두는 정적 화면이라 자바스크립트 없이도 보이게 만듭니다("다시 시도"도 단추가 아닌 링크).
import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { btnOutline } from "@/components/ui";
import { PWA } from "@/lib/brand";

export const metadata: Metadata = { title: PWA.offlineTitle, robots: { index: false } };

export default function OfflinePage() {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
      <WifiOff size={36} className="text-muted" aria-hidden="true" />
      <h1 className="text-lg font-bold">{PWA.offlineTitle}</h1>
      <p className="text-sm text-muted">{PWA.offlineHint}</p>
      {/* 링크라서 자바스크립트가 없어도 동작: 연결이 돌아왔으면 첫 화면, 아직이면 이 화면이 다시 보임 */}
      <Link href="/" prefetch={false} className={btnOutline}>
        {PWA.retry}
      </Link>
    </div>
  );
}
