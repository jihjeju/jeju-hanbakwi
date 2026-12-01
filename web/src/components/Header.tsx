"use client";

// 위쪽 줄: 로고 + 검색 칸 + 메뉴 2개 (좁은 화면에서도 같은 줄에 들어갈 만큼 짧게)
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Mountain } from "lucide-react";
import { BRAND, NAV_ITEMS } from "@/lib/brand";
import { SearchBox } from "./SearchBox";

// 지금 주소가 메뉴의 href 에 해당하는지("/" 는 코스 상세(/courses/..)도 포함)
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/courses/");
  return pathname === href;
}

export function Header({ oreumNames = [] }: { oreumNames?: string[] }) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/" aria-label={BRAND.name} className="flex shrink-0 items-center gap-1.5 text-lg font-extrabold text-primary">
          <Mountain size={22} aria-hidden="true" />
          {/* 좁은 화면(휴대폰)에서는 검색 칸 자리를 위해 산 그림만 */}
          <span className="hidden sm:inline">{BRAND.name}</span>
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          {/* 검색 칸은 주소의 검색어를 읽어서 Suspense 로 감쌉니다(정적 화면도 미리 만들 수 있게) */}
          <Suspense fallback={<div className="h-9 w-28 sm:w-44" />}>
            <SearchBox oreumNames={oreumNames} />
          </Suspense>
          <nav aria-label="주요 메뉴" className="flex shrink-0 gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-pill px-3 py-1.5 text-sm font-semibold transition-colors md:px-4 md:py-2 ${
                    active ? "bg-primary text-white" : "text-ink hover:bg-sand"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
