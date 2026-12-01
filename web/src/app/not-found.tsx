// 없는 주소·없는 코스
import Link from "next/link";
import { Empty } from "@/components/States";
import { btnOutline } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center">
      <Empty title="찾는 코스가 없어요" hint="주소가 바뀌었거나 없어진 코스예요." />
      <Link href="/" className={btnOutline}>
        코스 목록으로
      </Link>
    </div>
  );
}
