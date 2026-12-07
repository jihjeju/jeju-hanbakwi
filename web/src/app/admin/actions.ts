"use server";

// 관리자 화면 · 내 정보: 화면(브라우저)이 부르면 Next 서버에서 api 를 불러 결과만 돌려줍니다.
// (api 의 CORS 허용 목록에 이 사이트가 없어도 되게, 후기와 같은 방식 — app/courses/[id]/actions.ts)
// 관리자인지는 api 가 토큰으로 확인합니다. 여기서 막지 않아도 관리자가 아니면 api 가 403 을 줍니다.
import type { Result } from "@/app/courses/[id]/actions";
import { getAdminOreums, getAdminUsers, getMe, patchAdminOreum, patchAdminUser, postAdminOreum } from "@/lib/api";
import type { AdminOreum, AdminOreumInput, AdminUser, CursorPage, Me } from "@/lib/types";

async function run<T>(job: () => Promise<T>): Promise<Result<T>> {
  try {
    return { data: await job() };
  } catch (e) {
    // 서버 액션에서 던진 오류 글은 배포 화면에서 가려지므로 { error } 로 돌려줍니다.
    return { error: e instanceof Error ? e.message : "알 수 없는 문제가 생겼어요." };
  }
}

export async function loadMe(token: string): Promise<Result<Me>> {
  return run(() => getMe(token));
}

export async function loadAdminUsers(token: string, q: string, cursor: string | null): Promise<Result<CursorPage<AdminUser>>> {
  return run(() => getAdminUsers(token, q, cursor));
}

export async function setUserSuspended(token: string, id: string, suspended: boolean): Promise<Result<AdminUser>> {
  return run(() => patchAdminUser(token, id, suspended));
}

export async function loadAdminOreums(
  token: string,
  q: string,
  hidden: boolean | null,
  cursor: string | null,
): Promise<Result<CursorPage<AdminOreum>>> {
  return run(() => getAdminOreums(token, q, hidden, cursor));
}

export async function createOreum(token: string, input: AdminOreumInput): Promise<Result<AdminOreum>> {
  return run(() => postAdminOreum(token, input));
}

export async function updateOreum(token: string, id: number, input: AdminOreumInput): Promise<Result<AdminOreum>> {
  return run(() => patchAdminOreum(token, id, input));
}
