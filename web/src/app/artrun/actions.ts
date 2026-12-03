"use server";

// 아트런 만들기: 화면(브라우저)이 누르면 Next 서버에서 api 를 불러 결과만 돌려줍니다.
// 주소(쿼리)를 쓰지 않아 내 위치가 주소창·방문 기록에 남지 않고, 후보를 바꿔 눌러도 다시 만들지 않습니다.
// 서버 액션에서 던진 오류 글은 배포 화면에서 가려지므로 { error } 로 돌려줍니다.
import { getArtrunNear, getArtrunRandom } from "@/lib/api";
import type { ArtRun } from "@/lib/types";

export type ArtrunResult = { run: ArtRun; error?: undefined } | { run?: undefined; error: string };

export async function makeArtrun(p: { lat?: number; lng?: number; exclude?: string }): Promise<ArtrunResult> {
  try {
    const run =
      p.lat !== undefined && p.lng !== undefined
        ? await getArtrunNear(p.lat, p.lng, p.exclude)
        : await getArtrunRandom(p.exclude);
    return { run };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요." };
  }
}
