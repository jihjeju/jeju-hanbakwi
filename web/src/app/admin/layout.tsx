// 관리자 화면은 검색에 나오지 않게 합니다(누구나 열 수는 있지만 서버가 관리자만 통과시킴).
import type { Metadata } from "next";

export const metadata: Metadata = { title: "관리자", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
