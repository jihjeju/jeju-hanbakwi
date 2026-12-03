"use client";

// 아트런 본문: [코스 생성하기 · 단어 입력 · 도형 고르기] → [후보 3개 비교 | 지도] → GPX 내보내기
import { useEffect, useState } from "react";
import { Shuffle, Sparkles } from "lucide-react";
import { useArtrun } from "@/hooks/useArtrun";
import { artrunHref, artrunName, outlinePathD, pickCandidate, roadLabel, scoreLabel } from "@/lib/artrun";
import { formatDistance } from "@/lib/course";
import type { ArtRun, ArtShape, ArtZone } from "@/lib/types";
import { ArtrunMap } from "./ArtrunMap";
import { GpxButton } from "./GpxButton";
import { Empty } from "./States";
import { btnPrimary, card, chip } from "./ui";

type Props = {
  run: ArtRun | null; // null: 단어에 맞는 도형이 없음
  shapes: ArtShape[];
  zones: ArtZone[];
  picked: number; // 고른 후보 번호(1~3)
  fromRandom: boolean; // "코스 생성하기"로 받은 결과 — 주소를 도형 주소로 바꿔 공유할 수 있게
  word: string;
  notice: string; // 단어가 안 맞았을 때 안내
};

function ShapeIcon({ outline, size = 28 }: { outline: [number, number][]; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d={outlinePathD(outline)} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function ArtrunView({ run, shapes, zones, picked, fromRandom, word, notice }: Props) {
  const { go, pending } = useArtrun();
  const [text, setText] = useState(word);
  const zone = run?.zone.key ?? zones[0]?.key ?? "";
  const cand = run ? pickCandidate(run, picked) : null;

  // "코스 생성하기" 결과도 새로 고침·링크 공유 때 같은 코스가 나오게 도형 주소로 바꿔 둠
  useEffect(() => {
    if (fromRandom && run) go({ shape: run.shape.key, zone: run.zone.key }, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromRandom, run?.shape.key, run?.zone.key]);

  return (
    <div className="space-y-5" aria-busy={pending}>
      <section className={`${card} space-y-4 p-4`} aria-label="아트런 만들기">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={btnPrimary}
            disabled={pending}
            onClick={() => go({ zone, exclude: run?.shape.key })}
          >
            <Sparkles size={16} aria-hidden="true" /> {pending ? "만드는 중..." : run ? "다시 생성" : "코스 생성하기"}
          </button>
          <form
            className="flex min-w-56 flex-1 items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) go({ word: text.trim(), zone });
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={20}
              placeholder="제주 단어 (예: 귤, 해녀, 조랑말)"
              aria-label="제주 단어"
              className="h-10 min-w-0 flex-1 rounded-pill border border-line bg-sand px-4 text-sm"
            />
            <button type="submit" className={chip(false)} disabled={pending || !text.trim()}>
              그리기
            </button>
          </form>
        </div>
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="제주 도형">
          {shapes.map((s) => {
            const on = run?.shape.key === s.key;
            return (
              <li key={s.key} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => go({ shape: s.key, zone })}
                  className={`${chip(on)} gap-1.5 whitespace-nowrap !px-3`}
                >
                  <ShapeIcon outline={s.outline} size={22} /> {s.name}
                </button>
              </li>
            );
          })}
        </ul>
        {zones.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">아트런 가능 구역</span>
            {zones.map((z) => (
              <button
                key={z.key}
                type="button"
                aria-pressed={z.key === zone}
                className={chip(z.key === zone)}
                onClick={() => go(run ? { shape: run.shape.key, zone: z.key } : { zone: z.key })}
              >
                {z.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {notice && (
        <p role="status" className="rounded-card bg-primary-soft px-4 py-3 text-sm">
          {notice}
        </p>
      )}

      {!run ? null : !cand ? (
        <Empty title={`${run.zone.name}에는 ${run.shape.name} 코스를 만들지 못했어요`} hint="다른 구역이나 도형을 골라 보세요." />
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
              <span className="text-primary"><ShapeIcon outline={run.shape.outline} size={32} /></span>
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
                      onClick={() => go({ shape: run.shape.key, zone: run.zone.key, c: c.rank })}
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
            <div className="flex flex-wrap gap-2">
              <GpxButton
                course={{ id: 0, name: artrunName(run, cand), path: cand.path, profile: [] }}
                pagePath={artrunHref({ shape: run.shape.key, zone: run.zone.key, c: cand.rank })}
              />
              <button type="button" className={chip(false)} disabled={pending} onClick={() => go({ zone: run.zone.key, exclude: run.shape.key })}>
                <Shuffle size={14} aria-hidden="true" className="mr-1" /> 다른 도형
              </button>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
              <li>도형은 미리 그린 제주 그림을 실제 걷는 길 위에 크기·회전·위치를 바꿔 가며 가장 잘 맞는 자리에 놓은 거예요.</li>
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
