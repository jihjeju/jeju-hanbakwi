// Supabase 는 "구글 로그인"에만 씁니다. 후기 같은 데이터는 전부 API 서버를 거칩니다.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** 설정 값이 둘 다 있으면 true. 없으면 로그인 기능만 꺼지고 나머지는 그대로 동작합니다. */
export const supabaseConfigured = Boolean(url && anonKey);

/** 로컬 연습 DB 전용 가짜 로그인 토큰. `npm run dev` 에서만 씁니다(배포 빌드에서는 늘 빈 값). */
export const devLoginToken = process.env.NODE_ENV === "development" ? (process.env.NEXT_PUBLIC_DEV_LOGIN_TOKEN ?? "") : "";

let client: SupabaseClient | null = null;

/** 브라우저에서만 부르세요. 설정이 비어 있으면 null. */
export function getSupabase(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  if (!client) client = createClient(url, anonKey);
  return client;
}
