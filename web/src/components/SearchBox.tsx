"use client";

// 위쪽 줄 검색 칸: 안으로 살짝 파인 칸 + 흐린 "검색하기" + 오른쪽 돋보기.
// 글자를 쓰면(초성만 맞아도) 러닝 코스가 지나는 오름을 5개까지 추천하고, 맞은 글자는 주황색 글씨로 보입니다.
// 추천을 고르거나 Enter(돋보기)를 누르면 코스 찾기 화면에서 ?q= 로 찾습니다.
// 찾은 말은 코스 상세로 가도 칸에 남고, 칸을 누르면(쓰는 중이 아닐 때) "최근 검색" 5개를 보여 줍니다(하나씩·전체 지우기).
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Clock, Mountain, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useOreumSuggest } from "@/hooks/useOreumSuggest";
import { useSearchHistory } from "@/hooks/useSearchHistory";
import { SEARCH_MAX, cleanSearch } from "@/lib/course";
import { buildQuery } from "@/lib/format";
import { splitByMatch } from "@/lib/hangul";
import { searchBoxText } from "@/lib/searchHistory";

const LIST_ID = "oreum-suggest";

type History = ReturnType<typeof useSearchHistory>;

export function SearchBox({ oreumNames = [] }: { oreumNames?: string[] }) {
  const pathname = usePathname();
  const urlQuery = cleanSearch(useSearchParams().get("q") ?? "");
  const history = useSearchHistory();
  const { setLast } = history;
  // 코스 찾기 화면의 검색어를 "마지막 검색어"로 (전체 목록으로 가면 빈 글로 바뀜)
  useEffect(() => {
    if (pathname === "/") setLast(urlQuery);
  }, [pathname, urlQuery, setLast]);
  const current = searchBoxText(pathname, urlQuery, history.lastSearch);
  // 보여 줄 검색어가 바뀌면(검색 지우기 등) 칸을 새로 만들어 같은 글자를 보여 줍니다.
  return <SearchForm key={current} initial={current} names={oreumNames} history={history} />;
}

function SearchForm({ initial, names, history }: { initial: string; names: string[]; history: History }) {
  const router = useRouter();
  const s = useOreumSuggest(names, initial);
  const [focused, setFocused] = useState(false);
  // 최근 검색: 칸을 눌렀고, 새로 쓰는 중이 아닐 때(빈 칸이거나 찾았던 말 그대로)
  const showRecent = focused && s.items.length === 0 && history.history.length > 0 && (s.text === "" || s.text === initial);

  function go(text: string) {
    const q = cleanSearch(text);
    s.setText(q);
    s.close();
    setFocused(false);
    history.add(q);
    router.push(`/${buildQuery({ q })}`);
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(s.chosen);
      }}
      className="relative w-full"
    >
      <label htmlFor="site-search" className="sr-only">
        코스·오름 이름으로 검색
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        value={s.text}
        onChange={(e) => s.change(e.target.value)}
        onKeyDown={s.keyDown}
        onFocus={() => setFocused(true)}
        onBlur={() =>
          setTimeout(() => {
            s.close();
            setFocused(false);
          }, 150)
        } // 추천·최근 검색을 누를 시간을 조금 줌
        maxLength={SEARCH_MAX}
        placeholder="검색하기"
        autoComplete="off"
        role="combobox"
        aria-expanded={s.items.length > 0}
        aria-controls={LIST_ID}
        aria-autocomplete="list"
        aria-activedescendant={s.active >= 0 ? `${LIST_ID}-${s.active}` : undefined}
        className="h-11 w-full rounded-pill border border-line bg-sand pl-3 pr-11 text-sm md:h-9 md:pr-8 shadow-[inset_0_1px_3px_rgb(0_0_0_/_0.12)] placeholder:text-muted/50 focus:bg-surface md:w-44"
      />
      <button
        type="submit"
        aria-label="검색"
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted/60 hover:text-primary md:w-8"
      >
        <Search size={16} aria-hidden="true" />
      </button>

      {showRecent && (
        <div className="absolute right-0 top-11 z-[1100] w-56 overflow-hidden rounded-card border border-line bg-surface py-1 shadow-lg">
          <div className="flex items-center justify-between px-3 py-1.5 text-xs text-muted">
            <span>최근 검색</span>
            <button
              type="button"
              // 누르는 순간 칸이 포커스를 잃어 목록이 닫히기 전에 처리
              onMouseDown={(e) => {
                e.preventDefault();
                history.clear();
              }}
              className="hover:text-ink"
            >
              전체 삭제
            </button>
          </div>
          <ul aria-label="최근 검색">
            {history.history.map((q) => (
              <li key={q} className="flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-primary-soft">
                <Clock size={14} className="shrink-0 text-muted" aria-hidden="true" />
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    go(q);
                  }}
                  className="min-w-0 flex-1 truncate text-left"
                >
                  {q}
                </button>
                <button
                  type="button"
                  aria-label={`${q} 검색 기록 지우기`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    history.remove(q);
                  }}
                  className="shrink-0 text-muted hover:text-ink"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {s.items.length > 0 && (
        <ul
          id={LIST_ID}
          role="listbox"
          aria-label="오름 추천"
          className="absolute right-0 top-11 z-[1100] w-56 overflow-hidden rounded-card border border-line bg-surface py-1 shadow-lg"
        >
          {s.items.map((item, i) => {
            const [before, hit, after] = splitByMatch(item.name, item.match);
            return (
              <li
                key={item.name}
                id={`${LIST_ID}-${i}`}
                role="option"
                aria-selected={i === s.active}
                // 누르는 순간 칸이 포커스를 잃어 목록이 닫히기 전에 고르도록 mousedown 에서 처리
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(item.name);
                }}
                onMouseEnter={() => s.setActive(i)}
                className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${
                  i === s.active ? "bg-primary-soft" : ""
                }`}
              >
                <Mountain size={14} className="shrink-0 text-oreum" aria-hidden="true" />
                <span>
                  {before}
                  <mark className="match-hit bg-transparent">{hit}</mark>
                  {after}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </form>
  );
}
