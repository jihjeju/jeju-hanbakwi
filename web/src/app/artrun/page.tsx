// 아트런: "아트런 만들기"를 누르면 제주 도형(귤 · 돌하르방 · 조랑말 …) 하나를 골라 그 모양을 길 위에 그리는 러닝 코스.
// "내 위치" 칸을 켜면 내 위치에서 출발하는 코스를 그때 만듭니다. 만들기는 화면(ArtrunView)이 서버 액션으로 부릅니다.
import type { Metadata } from "next";
import { ArtrunView } from "@/components/ArtrunView";

export const metadata: Metadata = { title: "아트런" };

export default function ArtrunPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">제주 아트런</h1>
        <p className="text-sm text-muted">달린 길이 지도 위에 제주 그림이 돼요. 내 위치를 켜고 아트런 만들기를 눌러 보세요.</p>
      </div>
      <ArtrunView />
    </div>
  );
}
