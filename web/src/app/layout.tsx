import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { Header } from "@/components/Header";
import { WelcomeDialog } from "@/components/ProfileDialogs";
import { getOreumNames } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: `${BRAND.name} - ${BRAND.tagline}`, template: `%s | ${BRAND.name}` },
  description: BRAND.description,
};

// 브라우저 주소창 색 (globals.css 의 primary 와 같은 값). colorScheme: 기기가 밝게·어둡게 둘 다 그릴 수 있음을 알림
export const viewport: Viewport = { themeColor: "#2E9E5B", colorScheme: "light dark" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // 검색 칸 추천용 오름 이름 (서버에서 한 번 받아 1시간 기억)
  const oreumNames = await getOreumNames();
  return (
    // suppressHydrationWarning: 아래 코드가 그리기 전에 class="dark" 를 붙여 서버 HTML 과 달라지는 것은 일부러임
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* 다크 모드: 화면이 그려지기 전에 테마를 정해 밝은 화면이 깜빡이지 않게 (lib/theme.ts) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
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
