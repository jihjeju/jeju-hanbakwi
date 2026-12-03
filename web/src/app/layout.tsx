import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { Header } from "@/components/Header";
import { WelcomeDialog } from "@/components/ProfileDialogs";
import { getOreumNames } from "@/lib/api";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: { default: `${BRAND.name} - ${BRAND.tagline}`, template: `%s | ${BRAND.name}` },
  description: BRAND.description,
};

// 브라우저 주소창 색 (globals.css 의 primary 와 같은 값)
export const viewport: Viewport = { themeColor: "#2E9E5B" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // 검색 칸 추천용 오름 이름 (서버에서 한 번 받아 1시간 기억)
  const oreumNames = await getOreumNames();
  return (
    <html lang="ko">
      <head>
        {/* Pretendard 글꼴. 불러오지 못하면 globals.css 의 시스템 글꼴로 대체됩니다. */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="min-h-screen antialiased">
        {/* 구글 로그인 상태(후기 쓰기에 씀)를 모든 화면에 나눠 줌 */}
        <AuthProvider>
          <Header oreumNames={oreumNames} />
          <main className="mx-auto w-full max-w-6xl px-4 pb-12 pt-5">{children}</main>
          {/* 처음 들어왔을 때 한 번: 로그인(준비 중) 또는 비회원으로 시작 → 내 정보 입력 */}
          <WelcomeDialog />
        </AuthProvider>
      </body>
    </html>
  );
}
