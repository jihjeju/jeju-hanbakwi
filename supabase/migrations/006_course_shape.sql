-- 006_course_shape.sql — 코스 모양 그림용 줄인 길 (서비스: 제주오름)
-- 004_courses.sql 다음에 실행합니다. (여러 번 실행해도 안전)
-- 목록 화면에서 코스마다 실제 길 모양을 작게 그리기 위해, 전체 길(path)을 48점 안팎으로 줄인 것을 따로 둡니다.
-- 값은 supabase/seed_course_shapes.sql 로 넣습니다(api/make_course_shapes.py 가 만듦).

alter table public.courses add column if not exists shape jsonb not null default '[]';  -- [[경도, 위도], ...]
