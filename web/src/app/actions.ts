"use server";

// 코스 찾기 "더 보기": 화면(브라우저)이 부르면 Next 서버에서 api 를 불러 다음 묶음만 돌려줍니다.
// 즐겨찾기(♥)는 첫 묶음(app/page.tsx)과 똑같이 쿠키에서 읽어, 이어지는 묶음도 같은 순서가 되게 합니다.
import { cookies } from "next/headers";
import type { Result } from "@/app/courses/[id]/actions";
import { getCourses } from "@/lib/api";
import { LIST_SIZE, type CourseFilters } from "@/lib/course";
import { FAV_COOKIE, parseFavCookie } from "@/lib/courseMarks";
import type { CourseList } from "@/lib/types";

export async function loadMoreCourses(filters: CourseFilters, cursor: string): Promise<Result<CourseList>> {
  try {
    const fav = parseFavCookie((await cookies()).get(FAV_COOKIE)?.value);
    return { data: await getCourses({ ...filters, fav }, LIST_SIZE, cursor) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요." };
  }
}
