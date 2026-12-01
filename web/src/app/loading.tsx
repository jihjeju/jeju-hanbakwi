// 서버가 코스를 불러오는 동안 보여 주는 화면 (Next 가 자동으로 씁니다)
import { Loading } from "@/components/States";

export default function LoadingPage() {
  return <Loading text="러닝 코스를 불러오는 중이에요..." />;
}
