-- 008_course_reviews.sql — 코스 별점 후기 (서비스: 제주오름)
-- 007 다음에 실행합니다. (여러 번 실행해도 안전)
--   rating    0~5, 0.5 단위 (rating*2 가 정수)
--   nickname  글쓴이가 정한 이름 — 이메일·구글 이름을 그대로 보여 주지 않으려고 따로 받습니다
--   한 사람은 한 코스에 후기 하나 (course_id, user_id 가 같으면 덮어씀)

create table if not exists public.course_reviews (
  id          bigint generated always as identity primary key,
  course_id   bigint not null references public.courses (id) on delete cascade,
  user_id     uuid   not null references auth.users (id) on delete cascade,
  nickname    text   not null default '러너' check (char_length(nickname) between 1 and 20),
  rating      numeric(2,1) not null check (rating between 0 and 5 and rating * 2 = floor(rating * 2)),
  body        text   not null default '' check (char_length(body) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (course_id, user_id)
);

-- 코스 화면은 최근 후기부터 보여 줍니다.
create index if not exists course_reviews_course_updated on public.course_reviews (course_id, updated_at desc);

-- 코스마다 평균 별점·후기 수. 목록(수백 코스)에서 후기 줄을 다 읽지 않으려고 DB 가 미리 묶습니다.
create or replace view public.course_review_stats as
  select course_id,
         round(avg(rating), 1)::float8 as rating_avg,
         count(*)::int                as review_count
  from public.course_reviews
  group by course_id;

-- 보안: 다른 표와 같습니다. 비밀 키를 가진 우리 서버(FastAPI)만 읽고 씁니다.
-- 화면은 이 표를 직접 만지지 않고, 서버가 확인한 user_id 로만 쓰고 지웁니다.
alter table public.course_reviews enable row level security;
revoke all on public.course_reviews from anon, authenticated;
revoke all on public.course_review_stats from anon, authenticated;
grant  all on public.course_reviews to service_role;
grant  select on public.course_review_stats to service_role;

-- PostgREST 가 새 표·뷰를 바로 알아보게 합니다.
notify pgrst, 'reload schema';
