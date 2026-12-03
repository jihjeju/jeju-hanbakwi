"use client";

// 휴대폰(md 미만) 아래쪽에 붙는 탭 줄: 코스 찾기 · 아트런 · 코치 · 내 코스 · 기준 안내 (앱 탭 줄과 같은 순서).
// 위쪽 줄에 메뉴를 다 넣으면 검색 칸이 잘려서, 좁은 화면에서는 메뉴를 엄지가 닿는 아래로 옮겼습니다.
// 높이는 globals.css 의 --bottom-nav (본문 아래 여백·코치 입력 칸도 이 값을 씀). 아이폰 홈 막대 자리만큼 아래를 더 띄웁니다.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Info, MessageCircle, Mountain, Spline } from "lucide-react";
import { useCourseMarks } from "@/hooks/useCourseMarks";
import { TAB_ITEMS } from "@/lib/brand";
import { myCoursesHref } from "@/lib/courseMarks";
import { activeNav, type NavHref } from "@/lib/nav";

const ICON: Record<NavHref, typeof Info> = {
  "/": Mountain,
  "/artrun": Spline,
  "/chat": MessageCircle,
  "/mine": Heart,
  "/about": Info,
};

export function BottomNav() {
  const current = activeNav(usePathname());
  const { marks } = useCourseMarks(); // 내 코스 주소에 즐겨찾기·완주한 코스 번호를 넣음 (위쪽 ♥ 와 같게)

  return (
    <nav
      aria-label="아래 메뉴"
      className="fixed inset-x-0 bottom-0 z-[1000] border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid h-14 max-w-md grid-cols-5">
        {TAB_ITEMS.map((item) => {
          const active = current === item.href;
          const Icon = ICON[item.href];
          return (
            <li key={item.href}>
              <Link
                href={item.href === "/mine" ? myCoursesHref(marks) : item.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? "text-primary-dark" : "text-muted hover:text-ink"
                }`}
              >
                {/* 고른 탭: 그림 뒤에 옅은 초록 알약 (앱 NavigationBar 의 표시와 같은 모양) */}
                <span className={`grid h-7 w-12 place-items-center rounded-pill ${active ? "bg-primary-soft" : ""}`}>
                  <Icon size={20} aria-hidden="true" strokeWidth={active ? 2.4 : 2} />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
