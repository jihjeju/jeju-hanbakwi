// 코스 상세의 "출입 안내": 출입 상태 배지 · 설명 · 근거(설명 · 출처 · 확인한 날)
import { ACCESS_HELP, accessTone, isLink } from "@/lib/course";
import type { Access, AccessNote } from "@/lib/types";
import { AccessBadge } from "./CourseCard";
import { card } from "./ui";

type Props = { access?: Access; notes?: AccessNote[] };

export function AccessInfo({ access = "확인 안 됨", notes = [] }: Props) {
  const tone = accessTone(access);
  // 조심해야 할 상태는 테두리 색으로 한 번 더 눈에 띄게
  const border = tone === "closed" ? "border-hard" : tone === "caution" ? "border-normal" : "";
  return (
    <section aria-label="출입 안내" className={`${card} ${border} space-y-2 p-4`}>
      <div className="flex items-center gap-2">
        <h2 className="font-bold">출입 안내</h2>
        <AccessBadge value={access} />
      </div>
      <p className="text-sm text-muted">{ACCESS_HELP[access] ?? ACCESS_HELP["확인 안 됨"]}</p>
      {notes.length > 0 && (
        <ul className="space-y-1.5 text-sm">
          {notes.map((n) => (
            <li key={n.text} className="leading-relaxed">
              {n.text}
              <span className="ml-1 text-xs text-muted">
                (
                {isLink(n.source) ? (
                  <a href={n.source} target="_blank" rel="noreferrer" className="underline">
                    출처
                  </a>
                ) : (
                  n.source
                )}{" "}
                · {n.checked} 확인)
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
