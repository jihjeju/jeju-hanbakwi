"use client";

// 아트런 본문: [내 위치 칸 · 아트런 만들기] → [후보 3개 비교 | 지도] → GPX 내보내기
import { LocateFixed, Sparkles, Spline } from "lucide-react";
import { useArtrun } from "@/hooks/useArtrun";
import { artrunName, outlinePathD, pickCandidate, roadLabel, scoreLabel } from "@/lib/artrun";
import { LOCATE_MESSAGE, formatDistance } from "@/lib/course";
import type { ArtShape } from "@/lib/types";
import { ArtrunMap } from "./ArtrunMap";
import { GpxButton } from "./GpxButton";
import { Empty, Loading } from "./States";
import { btnPrimary, card, chip } from "./ui";

function ShapeIcon({ outline, size = 28 }: { outline: ArtShape["outline"]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d={outlinePathD(outline)} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function ArtrunView() {
  const a = useArtrun();
  const { run } = a;
  const cand = run ? pickCandidate(run, a.picked) : null;
  const locateText = a.useMine
    ? a.locate !== "idle"
      ? LOCATE_MESSAGE[a.locate]
      : a.position
        ? "내 위치에서 출발해 한 바퀴 돌아오는 코스를 만들어요. (위치는 저장하지 않아요)"
        : ""
    : "내 위치를 켜지 않으면 제주 시내 코스 중에서 골라요.";

  return (
    <div className="space-y-5" aria-busy={a.pending}>
      <section className={`${card} space-y-3 p-4`} aria-label="아트런 만들기">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-pressed={a.useMine} onClick={a.toggleMine} className={`${chip(a.useMine)} gap-1.5`}>
            <LocateFixed size={16} aria-hidden="true" /> 내 위치
          </button>
          <button type="button" className={`${btnPrimary} flex-1 sm:flex-none`} disabled={!a.canMake} onClick={a.make}>
            <Sparkles size={16} aria-hidden="true" /> {a.pending ? "만드는 중..." : "아트런 만들기"}
          </button>
        </div>
        {locateText && (
          <p className="text-xs text-muted" aria-live="polite">
            {locateText}
          </p>
        )}
      </section>

      {a.error && (
        <p role="alert" className="rounded-card border border-hard/30 bg-surface px-4 py-3 text-sm text-hard">
          {a.error}
        </p>
      )}

      {a.pending && !run ? (
        <Loading text="제주 그림을 길 위에 그리는 중이에요..." />
      ) : !run ? (
        <Empty icon={Spline} title="아트런 만들기를 눌러 보세요" hint="귤 · 돌하르방 · 조랑말 · 동백 … 제주 그림 하나를 길 위에 그려 드려요." />
      ) : !cand ? (
        <Empty
          title={`${run.zone.name} 근처에는 ${run.shape.name} 모양을 그리지 못했어요`}
          hint="길이 듬성듬성한 곳이에요. 아트런 만들기를 다시 눌러 보세요."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div className="md:order-2">
            <ArtrunMap path={cand.path} target={cand.target} className="h-[46vh] min-h-72 md:sticky md:top-20 md:h-[calc(100vh-8rem)]" />
            <p className="mt-2 flex items-center gap-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-5 rounded-pill bg-primary" aria-hidden="true" /> 달릴 길
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-5 border-t-2 border-dashed border-accent" aria-hidden="true" /> 원래 도형
              </span>
            </p>
          </div>

          <section className="space-y-3 md:order-1" aria-label="코스 후보">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <span className="text-primary">
                <ShapeIcon outline={run.shape.outline} size={32} />
              </span>
              {run.shape.name} 아트런
              <span className="text-sm font-medium text-muted">{run.zone.name}</span>
            </h2>
            <ol className="space-y-2">
              {run.candidates.map((c) => {
                const on = c.rank === cand.rank;
                const road = roadLabel(c.big_road_pct);
                return (
                  <li key={c.rank}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => a.setPicked(c.rank)}
                      className={`${card} flex w-full items-center gap-3 p-3 text-left transition-colors ${on ? "!border-primary bg-primary-soft" : "hover:border-primary"}`}
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{c.rank}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">
                          완성도 {c.score}% <span className="text-sm font-medium text-muted">· {scoreLabel(c.score)}</span>
                        </span>
                        <span className="block text-sm text-muted">
                          {formatDistance(c.distance_m)} · 약 {c.minutes}분 · {c.kcal}kcal ·{" "}
                          <span className={road.caution ? "font-semibold text-hard" : ""}>{road.text}</span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <GpxButton course={{ id: 0, name: artrunName(run, cand), path: cand.path, profile: [] }} pagePath="/artrun" />
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
              <li>미리 그린 제주 그림을 실제 걷는 길 위에 크기·회전·위치를 바꿔 가며 가장 잘 맞게 놓은 거예요.</li>
              <li>완성도: 원래 도형(점선)과 달릴 길이 40m 안으로 겹치는 정도예요. 차도: 큰 찻길 위를 달리는 비율(40% 넘는 후보는 뺐어요).</li>
              <li>아직 길 안내는 없어요. GPX 를 워치·러닝 앱에 넣어 따라 달리세요. 밤에는 밝은 큰길로, 찻길은 인도로 달려 주세요.</li>
            </ul>
            <p className="text-xs text-muted">{run.source}</p>
          </section>
        </div>
      )}
    </div>
  );
}
