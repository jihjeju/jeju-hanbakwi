-- 005_oreum_images.sql — 오름 사진 칸 추가 (서비스: 제주오름)
-- 003_oreums.sql 다음에 실행합니다. (여러 번 실행해도 안전)
-- 사진은 위키미디어 공용(자유 라이선스)과 한국관광공사 포토코리아(공공누리 1유형) 사진입니다. 저작자·라이선스를 함께 저장해 화면에 보여 줍니다.
-- 값은 supabase/seed_oreum_images.sql 로 넣습니다(api/sync_oreum_images.py 가 만듦).

alter table public.oreums add column if not exists image_url        text;  -- 사진 주소(가로 480px)
alter table public.oreums add column if not exists image_credit     text;  -- 예: "홍길동 · CC BY-SA 4.0"
alter table public.oreums add column if not exists image_source_url text;  -- 사진 원본 설명 쪽 주소
