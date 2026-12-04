"use client";

// 위쪽 줄: 로고 + 검색 칸 + 메뉴 + 프로필.
// 휴대폰(md 미만)에서는 메뉴가 아래쪽 탭 줄(BottomNav)로 내려가서 로고 · 검색 · 프로필만 남기고 검색 칸을 넓게 씁니다.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense } from "react";
import { Heart, House, Mountain } from "lucide-react";
import { useCourseMarks } from "@/hooks/useCourseMarks";
import { myCoursesHref } from "@/lib/courseMarks";
import { BRAND, NAV_ITEMS } from "@/lib/brand";
import { activeNav } from "@/lib/nav";
import { ProfileButton } from "./ProfileDialogs";
import { SearchBox } from "./SearchBox";
import { ThemeToggle } from "./ThemeToggle";

export function Header({ oreumNames = [] }: { oreumNames?: string[] }) {
  const current = activeNav(usePathname());
  const router = useRouter();
  const { marks } = useCourseMarks(); // 내 코스 주소에 즐겨찾기·완주한 코스 번호를 넣음
  const mineActive = current === "/mine";

  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/" aria-label={BRAND.name} className="flex shrink-0 items-center gap-1.5 text-lg font-extrabold text-primary">
          <Mountain size={22} aria-hidden="true" />
          {/* 좁은 화면(휴대폰)에서는 검색 칸 자리를 위해 산 그림만 */}
          <span className="hidden sm:inline">{BRAND.name}</span>
        </Link>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
          {/* 검색 칸은 주소의 검색어를 읽어서 Suspense 로 감쌉니다(정적 화면도 미리 만들 수 있게). 휴대폰에서는 남는 폭을 모두 씀 */}
          <div className="min-w-0 flex-1 md:flex-none">
            <Suspense fallback={<div className="h-9 w-full md:w-44" />}>
              <SearchBox oreumNames={oreumNames} />
            </Suspense>
          </div>
          <nav aria-label="주요 메뉴" className="hidden shrink-0 items-center gap-1 md:flex">
            {/* 내 코스(즐겨찾기·완주한 코스): ♥ 그림만 */}
            <Link
              href={myCoursesHref(marks)}
              aria-label="내 코스"
              title="내 코스"
              aria-current={mineActive ? "page" : undefined}
              className={`grid size-9 place-items-center rounded-full transition-colors ${
                mineActive ? "bg-primary text-white" : "text-hard hover:bg-sand"
              }`}
            >
              <Heart size={18} aria-hidden="true" fill={marks.fav.length ? "currentColor" : "none"} />
            </Link>
            {NAV_ITEMS.map((item) => {
              const active = current === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-pill px-4 py-2 text-sm font-semibold transition-colors ${
                    active ? "bg-primary text-white" : "text-ink hover:bg-sand"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {/* 첫 화면으로: 조건(검색·칩·고른 코스)은 모두 주소에 있어 "/" 로 가면 처음 상태가 되고,
              이미 "/" 여도 refresh 로 서버에서 목록을 새로 받아 새로 고침처럼 보입니다.
              휴대폰에서는 아래 탭 줄의 "코스 찾기"와 겹쳐서 뺍니다. */}
          <button
            type="button"
            onClick={() => {
              router.push("/");
              router.refresh();
              window.scrollTo({ top: 0 });
            }}
            aria-label="첫 화면으로"
            title="첫 화면으로"
            className="hidden size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary transition-colors hover:bg-primary hover:text-white md:grid"
          >
            <House size={18} aria-hidden="true" />
          </button>
          {/* 해·달 스위치: 밝은 화면 ↔ 어두운 화면. 휴대폰에서는 프로필 말풍선 메뉴 안에만 둠 */}
          <div className="hidden md:flex">
            <ThemeToggle />
          </div>
          {/* 맨 오른쪽: 동그란 프로필 (누르면 말풍선 메뉴) */}
          <ProfileButton />
        </div>
      </div>
    </header>
  );
}
