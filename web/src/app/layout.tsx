import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { BottomNav } from "@/components/BottomNav";
import { Header } from "@/components/Header";
import { WelcomeDialog } from "@/components/ProfileDialogs";
import { ServiceWorker } from "@/components/ServiceWorker";
import { skipLink } from "@/components/ui";
import { getOreumNames } from "@/lib/api";
import { BRAND, PWA } from "@/lib/brand";
import { PWA_COLORS } from "@/lib/pwa";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: { default: `${BRAND.name} - ${BRAND.tagline}`, template: `%s | ${BRAND.name}` },
  description: BRAND.description,
  // 아이폰에서 "홈 화면에 추가"로 열면 주소창 없이 앱처럼 (안드로이드·PC 는 app/manifest.ts)
  appleWebApp: { capable: true, title: PWA.shortName, statusBarStyle: "default" },
};

// 브라우저 주소창 색 (globals.css 의 primary 와 같은 값). colorScheme: 기기가 밝게·어둡게 둘 다 그릴 수 있음을 알림
// viewportFit: "cover" — 아이폰 홈 막대 자리(safe-area)를 알려 줘서 아래 탭 줄이 그만큼 띄울 수 있게
export const viewport: Viewport = { themeColor: PWA_COLORS.primary, colorScheme: "light dark", viewportFit: "cover" };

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
        {/* 본문 바로가기: 키보드로만 쓰는 사람이 Tab 한 번에 위쪽 메뉴를 건너뛰게. 평소엔 숨고 초점을 받으면 보임 */}
        <a href="#main" className={skipLink}>
          {BRAND.skipToMain}
        </a>
        <AuthProvider>
          <Header oreumNames={oreumNames} />
          {/* 아래 여백: 휴대폰에서는 아래 탭 줄 높이(--bottom-nav, globals.css)만큼 더 띄워 마지막 내용이 가리지 않게 */}
          <main id="main" tabIndex={-1} className="mx-auto w-full outline-none max-w-6xl px-4 pb-[calc(3rem+var(--bottom-nav))] pt-5">{children}</main>
          {/* 휴대폰(md 미만) 아래쪽 탭 줄. 본문 뒤에 두어 같은 z 의 지도 버튼보다 위에 그려짐 */}
          <BottomNav />
          {/* 처음 들어왔을 때 한 번: 인사 + 내 정보 입력 (한 창) */}
          <WelcomeDialog />
          {/* 인터넷이 끊겼을 때 안내 화면 · 홈 화면 설치 (배포 화면에서만) */}
          <ServiceWorker />
        </AuthProvider>
      </body>
    </html>
  );
}
