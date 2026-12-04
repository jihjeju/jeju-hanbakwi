// 홈 화면 아이콘 PNG (/icons/icon-192.png 등). 빌드할 때 한 번 만들어 정적 파일처럼 내보냅니다.
import { appIconResponse } from "@/lib/appIcon";
import { PWA_ICONS, findIcon } from "@/lib/pwa";

export const dynamicParams = false; // 목록에 없는 이름은 404

export function generateStaticParams() {
  return PWA_ICONS.map((i) => ({ name: i.name }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const icon = findIcon((await params).name);
  if (!icon) return new Response("Not found", { status: 404 });
  return appIconResponse(icon.size, icon.maskable);
}
