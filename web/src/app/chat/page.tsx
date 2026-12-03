// 러닝 코스 코치 챗봇: 말로 조건을 주면 제주오름 코스 중에서 골라 추천합니다. 보내기는 화면(ChatView)이 서버 액션으로 부릅니다.
import type { Metadata } from "next";
import { ChatView } from "@/components/ChatView";
import { COACH } from "@/lib/brand";

export const metadata: Metadata = { title: COACH.title };

export default function ChatPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{COACH.title}</h1>
        <p className="text-sm text-muted">{COACH.intro}</p>
      </div>
      <ChatView />
    </div>
  );
}
