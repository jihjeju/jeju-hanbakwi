"""코스 모양(줄인 길) 만들기 → supabase/seed_course_shapes.sql 로 저장합니다.

실행(api 폴더에서, 로컬 DB 에 코스 자료가 있어야 함):
    python make_course_shapes.py

코스마다 실제 길(path)을 따라 고른 간격으로 48점 안팎을 골라 shape 칸에 넣습니다.
(인터넷이 필요 없고, 코스를 다시 만들었을 때 다시 실행하면 됩니다)
"""

import json
from pathlib import Path

from repo import get_repo
from services.course_math import shape_of

OUT = Path(__file__).parent.parent / "supabase" / "seed_course_shapes.sql"


def main():
    rows = get_repo().export_rows("courses", "id,key,path")
    lines = [
        "-- seed_course_shapes.sql — 코스 모양 그림용 줄인 길 (api/make_course_shapes.py 가 만든 파일, 직접 고치지 마세요)",
        "-- 006_course_shape.sql 와 seed_courses.sql 다음에 실행합니다. 여러 번 실행해도 안전합니다.",
        "",
    ]
    for r in rows:
        shape = json.dumps(shape_of(r["path"]), separators=(",", ":"))
        key = r["key"].replace("'", "''")
        lines.append(f"update public.courses set shape = '{shape}'::jsonb where key = '{key}';")
    OUT.write_text("\n".join(lines) + "\n", "utf-8")
    print(f"코스 모양 {len(rows)}개 → {OUT}")


if __name__ == "__main__":
    main()
