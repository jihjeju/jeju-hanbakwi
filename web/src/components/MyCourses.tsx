"use client";

// 내 코스 화면: "즐겨찾기" · "완주한 코스" 두 묶음. 표시는 이 브라우저에 저장된 것(hooks/useCourseMarks)을 따릅니다.
// 주소에 코스 번호가 없는데(메뉴로 처음 들어옴) 저장된 표시가 있으면, 그 번호들을 넣은 주소로 바꿔 서버에서 받아 옵니다.
import { Check, ChevronDown, Flag, Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCourseMarks } from "@/hooks/useCourseMarks";
import { COURSE_MARKS } from "@/lib/brand";
import { LIST_PREVIEW, myCoursesHref, previewList } from "@/lib/courseMarks";
import type { CourseSummary, OreumPoint } from "@/lib/types";
import { Challenges } from "./Challenges";
import { CourseCard } from "./CourseCard";
import { OreumStamps } from "./OreumStamps";
import { Empty } from "./States";
import { btnOutline } from "./ui";

type Props = {
  courses: CourseSummary[];
  hasIds: boolean;
  points: OreumPoint[] | null; // 오름 도장 지도의 점 (null = 서버에서 받지 못함)
};

export function MyCourses({ courses, hasIds, points }: Props) {
  const router = useRouter();
  const { marks } = useCourseMarks();
  const [open, setOpen] = useState<Record<string, boolean>>({}); // 묶음별 "더보기" 펼침
  const href = myCoursesHref(marks);

  // 표시가 바뀌어 새 코스를 받아 와야 하면(메뉴로 처음 들어옴 등) 주소를 바꿈
  const have = new Set(courses.map((c) => c.id));
  const missing = [...marks.fav, ...marks.ran].some((id) => !have.has(id));
  useEffect(() => {
    if (missing && href !== "/mine") router.replace(href);
  }, [missing, href, router]);

  const byId = new Map(courses.map((c) => [c.id, c]));
  const pick = (ids: number[]) => ids.map((id) => byId.get(id)).filter((c): c is CourseSummary => !!c);
  const groups = [
    { key: "fav", title: "즐겨찾기", icon: <Heart size={18} className="text-hard" fill="currentColor" aria-hidden="true" />, items: pick(marks.fav), empty: "코스 상세에서 ♥ 를 누르면 여기에 모여요.", emptyIcon: Heart },
    { key: "ran", title: "완주한 코스", icon: <Check size={18} className="text-primary" aria-hidden="true" />, items: pick(marks.ran), empty: "끝까지 달린 코스는 코스 상세에서 ✓ 를 눌러 보세요.", emptyIcon: Flag },
  ];
  const loading = missing && hasIds === false && href !== "/mine";

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold">내 코스</h1>
        <p className="text-sm text-muted">즐겨찾기와 완주한 코스는 이 기기(브라우저)에만 저장돼요.</p>
      </header>
      {/* 내 목록(즐겨찾기·완주)을 먼저: 처음 쓰는 사람에게 0 투성이 배지부터 보이지 않게. 배지·도장은 그 아래 */}
      {groups.map((g) => {
        const { shown, hidden } = previewList(g.items, !!open[g.key]);
        return (
        <section key={g.key} aria-label={g.title} className="space-y-3">
          <h2 className="flex items-center gap-1.5 font-bold">
            {g.icon} {g.title} <span className="text-sm font-normal text-muted">{g.items.length}개</span>
          </h2>
          {g.items.length ? (
            <ol className="space-y-3">
              {shown.map((c) => (
                <li key={c.id}>
                  <CourseCard course={c} index={c.no || undefined} />
                </li>
              ))}
            </ol>
          ) : (
            <Empty icon={g.emptyIcon} title={loading ? "불러오는 중이에요..." : `아직 ${g.title}가 없어요`} hint={loading ? undefined : g.empty} />
          )}
          {/* 5개가 넘으면 나머지는 접어 둠: 목록이 길어도 아래 배지·도장까지 금방 닿게 */}
          {g.items.length > LIST_PREVIEW && (
            <button
              type="button"
              className={`${btnOutline} min-h-11 w-full`}
              aria-expanded={!!open[g.key]}
              onClick={() => setOpen((o) => ({ ...o, [g.key]: !o[g.key] }))}
            >
              {open[g.key] ? COURSE_MARKS.less : COURSE_MARKS.more(hidden)}
              <ChevronDown size={18} aria-hidden="true" className={open[g.key] ? "rotate-180" : ""} />
            </button>
          )}
        </section>
        );
      })}
      {/* 완주한 코스를 아직 받아 오는 중이면 "0개 받음"으로 잘못 보이지 않게 숨김 */}
      {!missing && <Challenges ran={pick(marks.ran)} />}
      <OreumStamps ran={pick(marks.ran)} points={points} loading={missing} retryHref={href} />
    </div>
  );
}
