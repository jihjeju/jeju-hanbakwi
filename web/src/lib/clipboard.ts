// 글 복사 도우미 (코스 공유 · 프로필 메뉴의 "친구에게 알려 주기"가 함께 씀)

/** 글 복사: 새 방식(clipboard) → 안 되면 예전 방식(숨긴 칸 + copy 명령). 둘 다 안 되면 false */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement("textarea");
    box.value = text;
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.appendChild(box);
    box.select();
    // execCommand 는 오래된 방식이지만 clipboard 권한이 없을 때의 대안으로 씀
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}
