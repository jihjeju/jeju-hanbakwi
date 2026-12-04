// 내 코스: 즐겨찾기(♥)한 코스와 완주한 코스(✓). 표시는 이 브라우저에만 있으므로, 주소의 ids(코스 번호들)로
// 서버에서 그 코스들만 받아 오고, 어느 묶음에 넣을지는 화면(MyCourses)이 이 브라우저의 표시를 보고 정합니다.
import type { Metadata } from "next";
import { MyCourses } from "@/components/MyCourses";
import { ErrorState } from "@/components/States";
import { getCoursesByIds, getOreumPoints } from "@/lib/api";
import { parseIds } from "@/lib/courseMarks";
import type { CourseSummary, OreumPoint } from "@/lib/types";

export const metadata: Metadata = { title: "내 코스" };

type Props = { searchParams: Promise<{ ids?: string }> };

export default async function MinePage({ searchParams }: Props) {
  const ids = parseIds((await searchParams).ids);
  // 오름 도장 지도의 점: 코스와 함께 받되, 실패해도 내 코스 목록은 보이게 null(도장 지도 칸만 오류 안내)
  const pointsPromise: Promise<OreumPoint[] | null> = getOreumPoints().catch(() => null);
  let courses: CourseSummary[] = [];
  if (ids.length) {
    try {
      courses = await getCoursesByIds(ids);
    } catch (e) {
      return <ErrorState message={e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요."} retryHref={`/mine?ids=${ids.join(",")}`} />;
    }
  }
  return <MyCourses courses={courses} hasIds={ids.length > 0} points={await pointsPromise} />;
}
