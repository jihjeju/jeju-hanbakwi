"use client";

// 내 코스의 "오름 도장 지도": 완주한 코스가 지나는 오름마다 도장, 아직인 오름은 옅은 점, 위에 "제주 오름 N개 중 M개".
// 도장(또는 아래 이름 칩)을 누르면 그 오름 이름과 그 오름을 지나는 완주 코스(눌러서 코스 상세로).
// 계산은 lib/stamps.ts(순수 함수), 지도는 OreumStampMap. 오름 점은 내 코스 화면(app/mine)이 서버에서 받아 넘깁니다.
import Link from "next/link";
import { ChevronRight, CloudOff, Stamp } from "lucide-react";
import { useState } from "react";
import { formatDistance } from "@/lib/course";
import { stampBoard } from "@/lib/stamps";
import type { CourseSummary, OreumPoint } from "@/lib/types";
import { OreumStampMap } from "./OreumStampMap";
import { Loading } from "./States";
import { btnOutline, card } from "./ui";

type Props = {
  ran: CourseSummary[]; // 완주한 코스
  points: OreumPoint[] | null; // 오름 점들 (null = 서버에서 받지 못함)
  loading: boolean; // 완주한 코스를 아직 받아 오는 중
  retryHref: string;
};

export function OreumStamps({ ran, points, loading, retryHref }: Props) {
  const [pickedId, setPickedId] = useState<number | null>(null);
  const board = points ? stampBoard(points, ran) : null;
  const picked = board?.stamps.find((s) => s.id === pickedId) ?? null;

  return (
    <section aria-label="오름 도장 지도" className="space-y-3">
      <h2 className="flex flex-wrap items-center gap-1.5 font-bold">
        <Stamp size={18} className="text-camellia" aria-hidden="true" /> 오름 도장 지도
        {board && !loading && (
          <span className="text-sm font-normal text-muted">
            제주 오름 {board.total}개 중 <b className="font-bold text-camellia">{board.stamps.length}</b>개
          </span>
        )}
      </h2>

      {loading ? (
        <Loading text="도장 지도를 불러오는 중이에요..." />
      ) : !board ? (
        // 서버가 꺼져 있어도 내 코스의 나머지는 보이게, 이 칸에만 안내
        <div role="alert" className={`${card} flex flex-col items-center gap-2 p-6 text-center`}>
          <CloudOff size={28} className="text-muted" aria-hidden="true" />
          <p className="font-semibold">오름 위치를 불러오지 못했어요</p>
          <p className="text-sm text-muted">잠시 뒤 다시 시도해 주세요.</p>
          <Link href={retryHref} className={btnOutline}>
            다시 시도
          </Link>
        </div>
      ) : (
        <>
          {/* 진행 막대: 화면 읽기 프로그램에는 숫자로 */}
          <div
            role="progressbar"
            aria-label="오름 도장 진행"
            aria-valuemin={0}
            aria-valuemax={board.total}
            aria-valuenow={board.stamps.length}
            className="h-1.5 overflow-hidden rounded-full bg-line"
          >
            <div className="h-full rounded-full bg-camellia" style={{ width: `${board.total ? (board.stamps.length / board.total) * 100 : 0}%` }} />
          </div>
          <OreumStampMap board={board} pickedId={pickedId} onPick={setPickedId} />

          {board.stamps.length === 0 ? (
            <p className={`${card} p-4 text-center text-sm text-muted`}>코스를 완주하면 여기에 도장이 찍혀요. 코스 상세에서 ✓ 를 눌러 보세요.</p>
          ) : (
            <>
              {/* 도장 찍은 오름 이름 칩: 지도의 작은 도장을 누르기 어려울 때·키보드로 고를 때 */}
              <ul className="flex flex-wrap gap-1.5" aria-label="도장 찍은 오름">
                {board.stamps.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setPickedId(s.id === pickedId ? null : s.id)}
                      aria-pressed={s.id === pickedId}
                      className={`rounded-pill border px-3 py-1 text-sm transition-colors ${
                        s.id === pickedId ? "border-camellia bg-camellia text-white" : "border-line bg-surface text-ink hover:border-camellia"
                      }`}
                    >
                      {s.name}
                    </button>
                  </li>
                ))}
              </ul>
              {picked ? (
                <div className={`${card} p-4`} aria-live="polite">
                  <p className="font-bold">
                    {picked.name} <span className="text-sm font-normal text-muted">· 지나는 완주 코스 {picked.courses.length}개</span>
                  </p>
                  <ul className="mt-2 divide-y divide-line">
                    {picked.courses.map((c) => (
                      <li key={c.id}>
                        <Link href={`/courses/${c.id}`} className="flex items-center gap-2 py-2 text-sm hover:text-primary">
                          {c.no ? <span className="tabular-nums text-muted">{c.no}번</span> : null}
                          <span className="flex-1 font-medium">{c.name}</span>
                          <span className="text-muted">{formatDistance(c.distance_m)}</span>
                          <ChevronRight size={16} className="text-muted" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-muted">도장을 누르면 그 오름을 지나는 완주 코스를 볼 수 있어요.</p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
