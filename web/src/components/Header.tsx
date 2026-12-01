"use client";

// 위쪽 줄: 로고 + 메뉴 2개 (좁은 화면에서도 같은 줄에 들어갈 만큼 짧게)
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mountain } from "lucide-react";
import { BRAND, NAV_ITEMS } from "@/lib/brand";

// 지금 주소가 메뉴의 href 에 해당하는지("/" 는 코스 상세(/courses/..)도 포함)
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/courses/");
  return pathname === href;
}

export function Header() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-1.5 text-lg font-extrabold text-primary">
          <Mountain size={22} aria-hidden="true" />
          {BRAND.name}
        </Link>
        <nav aria-label="주요 메뉴" className="flex gap-1">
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
    </header>
  );
}
