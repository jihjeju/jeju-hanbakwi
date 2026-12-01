-- 004_courses.sql — 오름 러닝 코스 테이블 (서비스: 제주오름)
-- 003_oreums.sql 다음에 실행합니다. (여러 번 실행해도 안전)
-- 자료는 supabase/seed_courses.sql 로 넣습니다. 만드는 방법은 api/sync_courses.py 를 보세요.
--   길: OpenStreetMap 의 걷는 길(FOSSGIS 길찾기 서버) · 높이: AWS 공개 지형 타일(Mapzen Terrarium)

create table if not exists public.courses (
  id          bigint generated always as identity primary key,
  key         text not null unique,                     -- 다시 만들어도 같은 코스를 알아보는 이름 (예: loop:node/123)
  kind        text not null,                            -- loop(오름 하나 둘레) · link(가까운 오름 잇기)
  name        text not null,                            -- 예: 새별오름 둘레 코스
  oreum_id    bigint not null references public.oreums (id) on delete cascade,  -- 중심 오름
  via         text[] not null default '{}',             -- 지나는 오름 이름들
  distance_m  integer not null,                         -- 한 바퀴 거리(m)
  ascent_m    integer not null,                         -- 오르막 합계(m)
  max_grade   real not null,                            -- 가장 가파른 곳의 경사(%)
  difficulty  text not null,                            -- 쉬움 · 보통 · 어려움
  start_lat   double precision not null,                -- 출발점(= 도착점)
  start_lng   double precision not null,
  path        jsonb not null,                           -- 길 [[경도, 위도], ...]
  profile     jsonb not null,                           -- 높이 [[출발부터 거리(m), 높이(m)], ...]
  updated_at  timestamptz not null default now()
);

create index if not exists courses_oreum_idx on public.courses (oreum_id);

-- 보안: spots·oreums 와 같습니다. 비밀 키를 가진 우리 서버(FastAPI)만 읽습니다.
alter table public.courses enable row level security;
revoke all on public.courses from anon, authenticated;
grant  all on public.courses to service_role;
