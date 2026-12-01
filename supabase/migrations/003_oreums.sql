-- 003_oreums.sql — 오름 테이블 (주제: 오름 368 도장깨기)
-- 001·002 다음에 실행합니다. (여러 번 실행해도 안전)
-- 자료는 supabase/seed_oreums.sql 로 넣습니다(OpenStreetMap 에서 받은 제주 봉우리·화산).

create table if not exists public.oreums (
  id          bigint generated always as identity primary key,
  source      text not null default 'osm',            -- 어디서 온 자료인가 (osm = OpenStreetMap)
  source_id   text not null,                           -- 원본 번호 (예: node/123456)
  name        text not null,                           -- 이름 (예: 다랑쉬오름)
  name_en     text,                                    -- 영어 이름 (없을 수 있음)
  lat         double precision not null,
  lng         double precision not null,
  ele         integer,                                 -- 해발 높이(m), 모르면 null
  kind        text not null default 'peak',            -- peak · volcano · hill
  updated_at  timestamptz not null default now(),
  unique (source, source_id)                           -- 같은 원본을 다시 넣어도 한 줄만 유지
);

create index if not exists oreums_name_idx on public.oreums (name);

-- 보안: spots 와 같습니다. 공개 키로는 못 읽고, 비밀 키를 가진 우리 서버(FastAPI)만 읽습니다.
alter table public.oreums enable row level security;
revoke all on public.oreums from anon, authenticated;
grant  all on public.oreums to service_role;
