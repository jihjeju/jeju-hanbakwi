"use client";

// 위쪽 줄: 로고 + 검색 칸 + 메뉴 2개 (좁은 화면에서도 같은 줄에 들어갈 만큼 짧게)
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense } from "react";
import { Heart, House, Info, MessageCircle, Mountain, Spline } from "lucide-react";
import { useCourseMarks } from "@/hooks/useCourseMarks";
import { myCoursesHref } from "@/lib/courseMarks";
import { BRAND, NAV_ITEMS } from "@/lib/brand";
import { ProfileButton } from "./ProfileDialogs";
import { SearchBox } from "./SearchBox";
import { ThemeToggle } from "./ThemeToggle";

// 좁은 화면(휴대폰)에서는 메뉴가 한 줄에 들어가게 그림만 보여 주는 메뉴 (글자는 화면 읽기 프로그램용으로 남김)
const MOBILE_ICON: Record<string, typeof Info> = { "/artrun": Spline, "/chat": MessageCircle, "/about": Info };

// 지금 주소가 메뉴의 href 에 해당하는지("/" 는 코스 상세(/courses/..)도 포함)
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/courses/");
  return pathname === href;
}

export function Header({ oreumNames = [] }: { oreumNames?: string[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const { marks } = useCourseMarks(); // 내 코스 주소에 즐겨찾기·완주한 코스 번호를 넣음
  const mineActive = pathname === "/mine";

  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/" aria-label={BRAND.name} className="flex shrink-0 items-center gap-1.5 text-lg font-extrabold text-primary">
          <Mountain size={22} aria-hidden="true" />
          {/* 좁은 화면(휴대폰)에서는 검색 칸 자리를 위해 산 그림만 */}
          <span className="hidden sm:inline">{BRAND.name}</span>
        </Link>
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {/* 검색 칸은 주소의 검색어를 읽어서 Suspense 로 감쌉니다(정적 화면도 미리 만들 수 있게) */}
          <Suspense fallback={<div className="h-9 w-24 sm:w-44" />}>
            <SearchBox oreumNames={oreumNames} />
          </Suspense>
          <nav aria-label="주요 메뉴" className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            {/* 내 코스(즐겨찾기·완주한 코스): 좁은 화면에서도 들어가게 ♥ 그림만 */}
            <Link
              href={myCoursesHref(marks)}
              aria-label="내 코스"
              title="내 코스"
              aria-current={mineActive ? "page" : undefined}
              className={`grid size-8 place-items-center rounded-full transition-colors md:size-9 ${
                mineActive ? "bg-primary text-white" : "text-hard hover:bg-sand"
              }`}
            >
              <Heart size={18} aria-hidden="true" fill={marks.fav.length ? "currentColor" : "none"} />
            </Link>
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = MOBILE_ICON[item.href];
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-pill px-1.5 py-1.5 text-sm font-semibold transition-colors sm:px-3 md:px-4 md:py-2 ${
                    active ? "bg-primary text-white" : "text-ink hover:bg-sand"
                  } ${item.href === "/" ? "hidden sm:block" : ""}`} // 휴대폰에서는 집 버튼이 코스 찾기를 대신함(한 줄에 들어가게)
                >
                  {Icon ? (
                    <>
                      <Icon size={18} aria-hidden="true" className="sm:hidden" />
                      <span className="sr-only sm:not-sr-only">{item.label}</span>
                    </>
                  ) : (
                    item.label
                  )}
                </Link>
              );
            })}
          </nav>
          {/* 첫 화면으로: 조건(검색·칩·고른 코스)은 모두 주소에 있어 "/" 로 가면 처음 상태가 되고,
              이미 "/" 여도 refresh 로 서버에서 목록을 새로 받아 새로 고침처럼 보입니다. */}
          <button
            type="button"
            onClick={() => {
              router.push("/");
              router.refresh();
              window.scrollTo({ top: 0 });
            }}
            aria-label="첫 화면으로"
            title="첫 화면으로"
            className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-primary transition-colors hover:bg-primary hover:text-white md:size-9"
          >
            <House size={18} aria-hidden="true" />
          </button>
          {/* 해·달 스위치: 밝은 화면 ↔ 어두운 화면. 휴대폰 폭에서는 한 줄에 다 들어가지 않아 프로필 창 안에만 둠 */}
          <div className="hidden sm:flex">
            <ThemeToggle />
          </div>
          {/* 맨 오른쪽: 동그란 프로필 (누르면 내 정보 보기·고치기) */}
          <ProfileButton />
        </div>
      </div>
    </header>
  );
}
