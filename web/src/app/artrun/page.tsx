// 아트런: "코스 생성하기"를 누르면 제주 도형(귤 · 돌하르방 · 조랑말 …) 하나를 골라 그 모양을 길 위에 그리는 러닝 코스.
// 조건은 주소(?shape=&zone=&c=)에 두고, 이 서버 화면이 api 에서 후보를 받아 옵니다.
import type { Metadata } from "next";
import { ArtrunView } from "@/components/ArtrunView";
import { ErrorState } from "@/components/States";
import { ApiError, getArtShapes, getArtrun } from "@/lib/api";
import { artrunHref, parseArtrunParams } from "@/lib/artrun";
import type { ArtRun, ArtShapes } from "@/lib/types";

export const metadata: Metadata = { title: "아트런" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ArtrunPage({ searchParams }: Props) {
  const p = parseArtrunParams(await searchParams);
  let list: ArtShapes;
  let run: ArtRun | null = null;
  let notice = "";
  try {
    list = await getArtShapes();
    try {
      run = await getArtrun(p);
    } catch (e) {
      // 맞는 도형이 없는 단어: 화면은 그대로 두고 안내만
      if (!(e instanceof ApiError && e.status === 404 && p.word)) throw e;
      notice = `'${p.word}' 에 맞는 도형이 아직 없어요. 이런 단어를 써 보세요: ${list.shapes.map((s) => s.name).join(" · ")}`;
    }
  } catch (e) {
    return <ErrorState message={e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요."} retryHref={artrunHref(p)} />;
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">제주 아트런</h1>
        <p className="text-sm text-muted">달린 길이 지도 위에 제주 그림이 돼요. 도형을 고르거나 단어를 넣거나, 그냥 코스 생성하기를 눌러 보세요.</p>
      </div>
      <ArtrunView
        key={`${run?.shape.key}:${run?.zone.key}:${p.word}`}
        run={run}
        shapes={list.shapes}
        zones={list.zones}
        picked={p.c}
        fromRandom={!p.shape && !p.word && run !== null}
        word={p.word}
        notice={notice}
      />
    </div>
  );
}
