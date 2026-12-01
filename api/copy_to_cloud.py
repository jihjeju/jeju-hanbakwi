"""로컬 DB(도커)의 자료를 진짜 Supabase 프로젝트로 옮깁니다: 관광지(spots) · 오름(oreums) · 러닝 코스(courses).

준비
  1. Supabase 대시보드 > SQL Editor 에서 supabase/migrations/001 ~ 005 를 차례로 실행해 표를 만듭니다.
  2. api/.env.cloud 파일을 만들고 진짜 프로젝트의 값을 넣습니다. (.env.* 는 git 에 올라가지 않습니다)
        SUPABASE_URL=https://xxxx.supabase.co
        SUPABASE_SERVICE_ROLE_KEY=...
실행(api 폴더에서, 로컬 DB 가 켜져 있어야 함):
    python copy_to_cloud.py
여러 번 실행해도 같은 원본은 덮어쓰므로 안전합니다.
"""

from pathlib import Path

from dotenv import dotenv_values
from supabase import create_client

from repo import SupabaseRepo, get_repo

CLOUD_ENV = Path(__file__).parent / ".env.cloud"

# 옮기지 않는 열: id(받는 쪽이 새로 매김), updated_at(받는 쪽 기본값)
SKIP = {"id", "updated_at"}


def strip(rows: list[dict]) -> list[dict]:
    return [{k: v for k, v in r.items() if k not in SKIP} for r in rows]


def main():
    cloud_env = dotenv_values(CLOUD_ENV)
    url, key = cloud_env.get("SUPABASE_URL", ""), cloud_env.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        raise SystemExit("api/.env.cloud 에 SUPABASE_URL 과 SUPABASE_SERVICE_ROLE_KEY 를 넣어 주세요.")
    if "localhost" in url or "127.0.0.1" in url:
        raise SystemExit("api/.env.cloud 에는 로컬이 아니라 진짜 Supabase 주소를 넣어 주세요.")

    local = get_repo()                                     # api/.env (로컬 DB)
    cloud = SupabaseRepo(create_client(url, key))          # api/.env.cloud (진짜 Supabase)

    spots = local.export_rows("spots")
    cloud.import_rows("spots", strip(spots), "source,source_id")
    print(f"관광지 {len(spots)}곳 옮김")

    oreums = local.export_rows("oreums")
    cloud.import_rows("oreums", strip(oreums), "source,source_id")
    print(f"오름 {len(oreums)}곳 옮김")

    # 코스의 oreum_id 는 DB 마다 다르므로 원본 번호(source_id)로 다시 맞춥니다.
    local_src = {o["id"]: o["source_id"] for o in oreums}
    cloud_id = {o["source_id"]: o["id"] for o in cloud.export_rows("oreums", "id,source_id")}
    courses = strip(local.export_rows("courses"))
    for c in courses:
        c["oreum_id"] = cloud_id[local_src[c["oreum_id"]]]
    cloud.import_rows("courses", courses, "key")
    print(f"러닝 코스 {len(courses)}개 옮김")


if __name__ == "__main__":
    main()
