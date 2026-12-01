"use client";

// 위쪽 줄 검색 칸: 안으로 살짝 파인 칸 + 흐린 "검색하기" + 오른쪽 돋보기.
// 코스·오름 이름 일부를 넣고 Enter(또는 돋보기)를 누르면 코스 찾기 화면에서 ?q= 로 찾습니다.
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { SEARCH_MAX, cleanSearch } from "@/lib/course";
import { buildQuery } from "@/lib/format";

export function SearchBox() {
  const router = useRouter();
  const current = cleanSearch(useSearchParams().get("q") ?? "");

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = cleanSearch(String(new FormData(e.currentTarget).get("q") ?? ""));
    router.push(`/${buildQuery({ q })}`);
  }

  return (
    <form role="search" onSubmit={submit} className="relative">
      <label htmlFor="site-search" className="sr-only">
        코스·오름 이름으로 검색
      </label>
      <input
        // 주소의 검색어가 바뀌면(검색 지우기 등) 칸도 새로 그려 같은 글자를 보여 줍니다.
        key={current}
        id="site-search"
        name="q"
        type="search"
        defaultValue={current}
        maxLength={SEARCH_MAX}
        placeholder="검색하기"
        autoComplete="off"
        className="h-9 w-28 rounded-pill border border-line bg-sand pl-3.5 pr-9 text-sm shadow-[inset_0_1px_3px_rgb(0_0_0_/_0.12)] placeholder:text-muted/50 focus:bg-surface sm:w-44"
      />
      <button
        type="submit"
        aria-label="검색"
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted/60 hover:text-primary"
      >
        <Search size={16} aria-hidden="true" />
      </button>
    </form>
  );
}
