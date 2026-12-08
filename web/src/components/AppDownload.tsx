// 기준 안내 맨 아래: 안드로이드 앱 받기 카드 (이 사이트를 주소창 없이 앱처럼 여는 설치 파일)
import { Download, Smartphone } from "lucide-react";
import { APP_DOWNLOAD } from "@/lib/brand";
import { btnPrimary, card } from "./ui";

export function AppDownload() {
  return (
    <section aria-label={APP_DOWNLOAD.label} className={`${card} flex flex-col gap-3 p-4 sm:flex-row sm:items-center`}>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
        <Smartphone size={24} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-bold">제주오름 앱</h2>
        <p className="text-xs leading-relaxed text-muted">{APP_DOWNLOAD.howTo}</p>
      </div>
      <a href={APP_DOWNLOAD.href} download={APP_DOWNLOAD.fileName} className={`${btnPrimary} shrink-0`}>
        <Download size={16} aria-hidden="true" /> {APP_DOWNLOAD.label}
      </a>
    </section>
  );
}
