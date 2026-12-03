-- 007_chat_usage.sql — 코치 챗봇 사용량 (서비스: 제주오름)
-- 006 다음에 실행합니다. (여러 번 실행해도 안전)
-- 로그인이 아직 없어 "기기 번호"(화면이 처음 한 번 만든 무작위 번호)마다 셉니다.
--   used          서버의 Gemini 키로 AI 답을 받은 횟수 (무료 3번까지)
--   minute_start  분당 제한을 세기 시작한 때, minute_count 그 뒤 1분 안에 보낸 횟수
-- 질문 글·본인 키는 저장하지 않습니다.

create table if not exists public.chat_usage (
  device_id     text primary key,
  used          integer not null default 0,
  minute_start  timestamptz not null default now(),
  minute_count  integer not null default 0,
  updated_at    timestamptz not null default now()
);

-- 보안: 다른 표와 같습니다. 비밀 키를 가진 우리 서버(FastAPI)만 읽고 씁니다.
alter table public.chat_usage enable row level security;
revoke all on public.chat_usage from anon, authenticated;
grant  all on public.chat_usage to service_role;
