"""오름 사진 찾기 → supabase/seed_oreum_images.sql 로 저장합니다.

실행(api 폴더에서, 로컬 DB 에 오름 자료가 있어야 함):
    python sync_oreum_images.py

찾는 순서 (오름마다)
  1. 한국어 위키백과에 같은 이름의 글이 있고, 그 글의 대표 사진이 있으면 그 사진.
     이름이 같은 다른 산(동명이산)을 고르지 않도록, 글의 좌표가 오름에서 3km 안일 때만 씁니다.
     (좌표가 없는 글은 이름에 '오름'이 들어 있을 때만)
  2. 없으면 위키미디어 공용의 위치 있는 사진 중, 오름 2km 안에서 찍었고 파일 이름에 오름 이름이 들어간 가장 가까운 것.
  3. 없으면 한국관광공사 관광사진(포토코리아, 공공누리 1유형)에서 오름 이름으로 찾은 사진.
     사진 제목에 오름 이름이 들어 있고 촬영지가 제주인 것만 씁니다. (api/.env 의 TOUR_API_KEY 가 있을 때만)
  4. 그래도 없으면 사진 없음(null) → 화면은 대체 그림.
     (이름 없이 "가장 가까운 사진"을 고르면 뱀·도롱뇽·화장실 사진처럼 오름과 상관없는 사진이 섞여서 쓰지 않습니다)
위키미디어는 자주 부르면 막으므로, 공용 사진 위치는 오름마다 묻지 않고 제주를 칸으로 나눠 한꺼번에 받습니다
(.photo_cache.json 에 저장해 두고 다시 실행하면 이어서 합니다).
사진은 위키미디어 공용에 있는 자유 라이선스 파일만 씁니다. 저작자·라이선스·원본 주소를 함께 저장합니다.
"""

import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from dotenv import dotenv_values

from repo import get_repo
from services.course_math import distance_m

WIKI = "https://ko.wikipedia.org/w/api.php"
COMMONS = "https://commons.wikimedia.org/w/api.php"
# 위키미디어는 누가 부르는지 이름을 요구합니다(개인 정보는 넣지 않습니다)
HEADERS = {"User-Agent": "jeju-oreum-course-builder/0.1 (learning project)"}
THUMB_WIDTH = 480
OUT = Path(__file__).parent.parent / "supabase" / "seed_oreum_images.sql"
CACHE = Path(__file__).parent / ".photo_cache.json"
NEAR_NAME_M = 2000     # 이름이 맞으면 쓰는 거리
TOUR_PHOTO = "https://apis.data.go.kr/B551011/PhotoGalleryService1/gallerySearchList1"
TOUR_CREDIT_SITE = "https://phoko.visitkorea.or.kr"  # 포토코리아 (사진마다 따로 주소가 없어 사이트로 연결)

# 자유 라이선스로 보지 않는 것(혹시 섞여 있으면 버림)
NOT_FREE = re.compile(r"fair use|non-free|비자유", re.I)


def ask(url: str, **params) -> dict:
    """위키미디어 API 한 번 부르기. (위키미디어가 httpx 요청을 막아서 파이썬 기본 urllib 을 씁니다)"""
    params |= {"action": "query", "format": "json", "formatversion": 2}
    request = urllib.request.Request(url + "?" + urllib.parse.urlencode(params), headers=HEADERS)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=30) as res:
                body = json.load(res)
            time.sleep(1)  # 무료 서버 예절: 1초에 한 번
            return body
        except urllib.error.HTTPError as e:
            # 429(너무 자주 부름)면 서버가 알려 준 만큼(없으면 30초) 쉬었다가 다시
            wait = int(e.headers.get("Retry-After") or 30) if e.code == 429 else 5
            print(f"    잠시 쉬는 중 ({e.code}, {wait}초)", flush=True)
            time.sleep(wait)
        except OSError:
            time.sleep(5 * (attempt + 1))
    return {}


def simple(text: str) -> str:
    """이름 비교용: 글자·숫자만 남기고 소문자로"""
    return re.sub(r"[^0-9a-z가-힣]", "", text.lower())


def from_wikipedia(oreums: list[dict]) -> dict[str, str]:
    """오름 원본 번호(osm_id) → 위키백과 글의 대표 사진 파일 이름"""
    found = {}
    for i in range(0, len(oreums), 50):
        chunk = oreums[i : i + 50]
        body = ask(WIKI, redirects=1, prop="pageimages|coordinates", piprop="name",
                   titles="|".join(o["name"] for o in chunk))
        q = body.get("query", {})
        # 넘겨주기(redirect)·정규화된 제목을 원래 이름으로 되돌리기
        back = {}
        for step in q.get("normalized", []) + q.get("redirects", []):
            back[step["to"]] = back.get(step["from"], step["from"])
        for page in q.get("pages", []):
            image = page.get("pageimage")
            if not image:
                continue
            title = back.get(page["title"], page["title"])
            for o in chunk:
                if o["name"] != title:
                    continue
                coords = page.get("coordinates")
                if coords:
                    if distance_m(o["lat"], o["lng"], coords[0]["lat"], coords[0]["lon"]) > 3000:
                        continue  # 이름만 같은 다른 곳
                elif "오름" not in o["name"]:
                    continue
                found[o["osm_id"]] = image
    return found


def commons_photos_in_jeju() -> list[dict]:
    """제주를 약 10km 칸으로 나눠 칸마다 반지름 7.5km 안의 위치 있는 사진(최대 500장)을 받습니다."""
    cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}
    for lat in (33.22, 33.31, 33.40, 33.49):
        for lng in (126.18, 126.29, 126.40, 126.51, 126.62, 126.73, 126.84, 126.95):
            key = f"{lat},{lng}"
            if key in cache:
                continue
            body = ask(COMMONS, list="geosearch", gscoord=f"{lat}|{lng}", gsradius=7500, gsnamespace=6, gslimit=500)
            if "query" not in body:
                continue  # 실패한 칸은 다음 실행 때 다시
            cache[key] = [
                {"title": h["title"], "lat": h["lat"], "lng": h["lon"]} for h in body["query"]["geosearch"]
            ]
            CACHE.write_text(json.dumps(cache, ensure_ascii=False), "utf-8")
            print(f"  사진 위치 칸: {len(cache[key])}장", flush=True)
    seen, photos = set(), []
    for key, hits in cache.items():
        if key.startswith("tour:"):
            continue  # 관광사진 API 결과(같은 파일에 함께 저장)는 여기서 쓰지 않음
        for h in hits:
            if h["title"] not in seen:
                seen.add(h["title"])
                photos.append(h)
    return photos


def pick_nearby(o: dict, photos: list[dict]) -> str | None:
    """파일 이름에 오름 이름(한글 또는 영어)이 들어간, 2km 안의 가장 가까운 사진"""
    keys = {simple(o["name"].replace("오름", "")) or simple(o["name"])}
    if o.get("name_en"):
        keys.add(simple(re.sub(r"(?i)[- ]?oreum", "", o["name_en"])))
    # 너무 짧은 이름은 엉뚱한 파일과 겹칩니다(예: "gwa" → Gwakji 해변). 한글 2자, 영어 4자 이상만.
    keys = {k for k in keys if len(k) >= (2 if re.search("[가-힣]", k) else 4)}
    near = sorted((distance_m(o["lat"], o["lng"], p["lat"], p["lng"]), p["title"]) for p in photos)
    for d, title in near:
        if d > NEAR_NAME_M:
            break
        if any(k in simple(title) for k in keys):
            return title.removeprefix("File:")
    return None


def file_info(names: list[str]) -> dict[str, dict]:
    """파일 이름 → {image_url, image_credit, image_source_url}. 공용에 없거나 자유 라이선스가 아니면 뺌."""
    info = {}
    for i in range(0, len(names), 50):
        chunk = names[i : i + 50]
        body = ask(COMMONS, prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=THUMB_WIDTH,
                   titles="|".join("File:" + n for n in chunk))
        q = body.get("query", {})
        back = {n["to"]: n["from"] for n in q.get("normalized", [])}
        for page in q.get("pages", []):
            if page.get("missing") or not page.get("imageinfo"):
                continue
            ii = page["imageinfo"][0]
            meta = ii.get("extmetadata", {})
            license_name = meta.get("LicenseShortName", {}).get("value", "")
            if not license_name or NOT_FREE.search(license_name):
                continue
            artist = re.sub(r"<[^>]+>", "", meta.get("Artist", {}).get("value", "")).strip()
            artist = html.unescape(artist)[:80] or "작자 미상"
            name = back.get(page["title"], page["title"]).removeprefix("File:")
            info[name] = {
                "image_url": ii.get("thumburl") or ii["url"],
                "image_credit": f"{artist} · {license_name}",
                "image_source_url": ii["descriptionurl"],
            }
    return info


def tour_title_matches(name: str, title: str) -> bool:
    """사진 제목이 이 오름을 가리키는가.
    - 이름 앞에 다른 한글이 붙으면 다른 곳 (예: "돌오름" ↔ "안돌오름", "물오름" ↔ "정물오름")
    - 이름이 오름·봉·산·악으로 끝나지 않으면(예: "사려니") 제목에 "이름+오름"이 있어야 함 ("사려니숲길" 제외)
    """
    word = name if re.search(r"(오름|봉|산|악)$", name) else name + "오름"
    return re.search(r"(?<![가-힣])" + re.escape(word), title) is not None


def from_tour_photos(oreums: list[dict], key: str) -> dict[str, dict]:
    """한국관광공사 관광사진 API 에서 오름 이름으로 찾기 → osm_id: {image_url, image_credit, image_source_url}

    하루 1,000번까지라서 받은 결과는 .photo_cache.json 에 저장해 두고 다시 묻지 않습니다.
    """
    cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}
    found = {}
    asked = 0
    for o in oreums:
        ck = f"tour:{o['name']}"
        if ck not in cache:
            params = {"serviceKey": key, "MobileOS": "ETC", "MobileApp": "JejuOreum", "_type": "json",
                      "numOfRows": 30, "pageNo": 1, "keyword": o["name"]}
            try:
                with urllib.request.urlopen(TOUR_PHOTO + "?" + urllib.parse.urlencode(params), timeout=30) as res:
                    body = json.load(res)
            except (OSError, ValueError):
                continue  # 실패하면 다음 실행 때 다시
            items = ((body.get("response", {}).get("body", {}).get("items") or {}).get("item")) or []
            if isinstance(items, dict):
                items = [items]
            cache[ck] = [
                {k: it.get(k, "") for k in ("galTitle", "galPhotographyLocation", "galPhotographer", "galWebImageUrl")}
                for it in items
            ]
            CACHE.write_text(json.dumps(cache, ensure_ascii=False), "utf-8")
            asked += 1
            time.sleep(0.2)
        for it in cache[ck]:
            if tour_title_matches(o["name"], it["galTitle"]) and "제주" in it["galPhotographyLocation"]                     and it["galWebImageUrl"].startswith("http"):
                found[o["osm_id"]] = {
                    "image_url": it["galWebImageUrl"].replace("http://", "https://"),
                    "image_credit": f"{it['galPhotographer'] or '한국관광공사'} · 한국관광공사 포토코리아 (공공누리 1유형)",
                    "image_source_url": TOUR_CREDIT_SITE,
                }
                break
    print(f"관광사진 API: {asked}번 물음, 사진 찾은 오름 {len(found)}곳", flush=True)
    return found


def sql_text(v) -> str:
    return "null" if v is None else "'" + str(v).replace("'", "''") + "'"


def main():
    oreums = get_repo().list_oreums()
    chosen = from_wikipedia(oreums)
    print(f"위키백과 글 사진: {len(chosen)}곳", flush=True)
    photos = commons_photos_in_jeju()
    print(f"제주의 위치 있는 공용 사진: {len(photos)}장", flush=True)
    for o in oreums:
        if o["osm_id"] not in chosen:
            name = pick_nearby(o, photos)
            if name:
                chosen[o["osm_id"]] = name
    print(f"사진을 고른 오름: {len(chosen)}곳", flush=True)
    info = file_info(sorted(set(chosen.values())))
    pictures = {o["osm_id"]: info[chosen[o["osm_id"]]] for o in oreums if chosen.get(o["osm_id"]) in info}

    tour_key = dotenv_values(Path(__file__).parent / ".env").get("TOUR_API_KEY", "").strip()
    if tour_key:
        rest = [o for o in oreums if o["osm_id"] not in pictures]
        pictures |= from_tour_photos(rest, tour_key)
    else:
        print("TOUR_API_KEY 가 없어 관광사진은 건너뜁니다.", flush=True)

    lines = [
        "-- seed_oreum_images.sql — 오름 사진 (api/sync_oreum_images.py 가 만든 파일, 직접 고치지 마세요)",
        "-- 005_oreum_images.sql 와 seed_oreums.sql 다음에 실행합니다. 여러 번 실행해도 안전합니다.",
        "-- 사진: 위키미디어 공용(자유 라이선스) · 한국관광공사 포토코리아(공공누리 1유형) — 출처를 화면에 꼭 표시합니다.",
        f"-- 만든 날: {time.strftime('%Y-%m-%d')}",
        "",
    ]
    count = 0
    for o in oreums:
        pic = pictures.get(o["osm_id"])
        if not pic:
            continue
        count += 1
        lines.append(
            f"update public.oreums set image_url = {sql_text(pic['image_url'])},"
            f" image_credit = {sql_text(pic['image_credit'])}, image_source_url = {sql_text(pic['image_source_url'])}"
            f" where source = 'osm' and source_id = {sql_text(o['osm_id'])};"
        )
    OUT.write_text("\n".join(lines) + "\n", "utf-8")
    print(f"사진 있는 오름 {count}/{len(oreums)}곳 → {OUT}")


if __name__ == "__main__":
    main()
