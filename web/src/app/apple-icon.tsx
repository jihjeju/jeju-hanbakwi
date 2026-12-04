// 아이폰 "홈 화면에 추가" 아이콘 (Next.js 가 <link rel="apple-touch-icon"> 을 붙여 줌).
// 아이폰이 모서리를 직접 둥글리므로 maskable 처럼 꽉 찬 사각형으로 그립니다.
import { appIconResponse } from "@/lib/appIcon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return appIconResponse(size.width, true);
}
