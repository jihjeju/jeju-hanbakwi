-- 009_admin.sql — 관리자 화면에 필요한 것 (오름 숨김, 사용자 목록·이용 정지)
-- 008 다음에 Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣고 실행합니다. (여러 번 실행해도 안전)

-- 1) 오름 숨김 ---------------------------------------------------------------
-- 관리자가 지우는 대신 숨깁니다. 숨긴 오름은 오름 목록·상세·도장 지도에 나오지 않습니다.
-- (지우면 그 오름을 중심으로 한 코스와 사람들의 도장 기록이 어긋나므로, 되돌릴 수 있는 숨김을 씁니다)
alter table public.oreums add column if not exists hidden boolean not null default false;

-- 2) 사용자 목록 -------------------------------------------------------------
-- 로그인 정보(auth.users)는 Supabase 가 관리하는 곳이라 우리 서버가 목록으로 넘겨 보기 어렵습니다.
-- 그래서 가입할 때마다 한 줄씩 따라 적는 표를 둡니다. 이용 정지 여부도 여기에 적습니다.
create table if not exists public.profiles (
  no          bigint generated always as identity primary key,   -- 가입 순서 번호
  id          uuid not null unique references auth.users (id) on delete cascade,
  email       text,
  suspended   boolean not null default false,                    -- true 면 코스 후기를 쓰거나 고치지 못함
  created_at  timestamptz not null default now()
);

-- 새로 가입하면 profiles 에 한 줄을 자동으로 넣습니다.
-- security definer: 가입 처리를 하는 쪽(auth)이 public.profiles 에 쓸 수 있게 함수 주인의 권한으로 실행합니다.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 이 파일을 실행하기 전에 이미 가입한 사람도 넣어 줍니다.
insert into public.profiles (id, email)
select u.id, u.email from auth.users u
on conflict (id) do nothing;

-- 3) 관리자 화면용 보기(view) -------------------------------------------------
-- 사용자마다 후기 수를 따로 물으면 20명에 20번을 묻게 됩니다. 한 번에 세어 주는 보기를 둡니다.
-- security_invoker: 보기를 부른 쪽의 권한으로 아래 표들을 읽습니다(공개 키로는 읽히지 않게).
create or replace view public.admin_users
with (security_invoker = true) as
select
  p.no,
  p.id,
  p.email,
  p.suspended,
  p.created_at,
  (select count(*) from public.course_reviews r where r.user_id = p.id) as review_count
from public.profiles p;

-- 4) 보안 ------------------------------------------------------------------
-- 다른 표와 같은 원칙: 공개 키(anon)로는 읽을 수도 쓸 수도 없고, 우리 서버(service_role)만 접근합니다.
-- 보기(view)는 표와 따로 권한을 가지므로 빠뜨리지 않고 막습니다.
alter table public.profiles enable row level security;

revoke all on public.profiles, public.admin_users from anon, authenticated;
grant  all on public.profiles to service_role;
grant  select on public.admin_users to service_role;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 표 모양이 바뀐 것을 API 쪽에 알립니다. (Supabase 는 스스로 알아채지만, 로컬 Docker 에서는 필요합니다)
notify pgrst, 'reload schema';
