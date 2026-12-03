// 메뉴에서 "지금 보는 화면"을 고르는 규칙 (위쪽 메뉴와 아래쪽 탭 줄이 함께 씀)
import { TAB_ITEMS } from "./brand";

export type NavHref = (typeof TAB_ITEMS)[number]["href"];

/**
 * 주소(pathname)에 해당하는 메뉴의 href. 해당하는 메뉴가 없으면 null.
 * 코스 상세(/courses/12)는 코스 찾기에서 들어가므로 "/" 로 봅니다.
 */
export function activeNav(pathname: string): NavHref | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname; // 끝의 / 는 무시
  if (path === "/" || path.startsWith("/courses/")) return "/";
  return TAB_ITEMS.find((t) => t.href === path)?.href ?? null;
}
