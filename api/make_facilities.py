"""제주의 주차장 · 화장실 · 버스 정류장을 OpenStreetMap 에서 받아 → api/data/jeju_facilities.json 로 저장합니다.

실행(api 폴더에서):
    python make_facilities.py

하는 일
  1. Overpass(OSM 검색 서버)에 종류마다 한 번씩 제주 섬 전체를 묻습니다. 서버가 자주 바쁘므로 거울 서버를 차례로 시도합니다.
  2. services/nearby.py 의 parse_elements 로 [종류, 이름, 위도, 경도] 만 남겨 저장합니다.
     DB 표가 아니라 서버와 함께 배포되는 파일이라 클라우드 DB 를 고치지 않아도 됩니다(services/nearby.py 가 읽음).

시설은 자주 바뀌지 않으니 몇 달에 한 번 다시 실행하면 됩니다.
"""

import json
import time

import httpx

from services.nearby import FILE, parse_elements

URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
HEADERS = {"User-Agent": "jeju-oreum-facilities/0.1 (learning project)"}
BBOX = "33.1,126.1,33.6,127.0"  # 제주 섬 전체 (남, 서, 북, 동)
PARTS = [
    f'nwr["amenity"="parking"]({BBOX});',
    f'nwr["amenity"="toilets"]({BBOX});',
    f'node["highway"="bus_stop"]({BBOX});',
]


def fetch(part: str) -> list[dict]:
    query = f"[out:json][timeout:120];({part});out center tags;"
    for attempt in range(3):
        for url in URLS:
            try:
                res = httpx.post(url, data={"data": query}, headers=HEADERS, timeout=150)
                if res.status_code == 200:
                    return res.json()["elements"]
                print(f"  {url} → {res.status_code}")
            except (httpx.HTTPError, ValueError, KeyError) as e:
                print(f"  {url} → {type(e).__name__}")
        time.sleep(30)  # 모두 바쁘면 잠깐 쉬었다가 다시
    raise SystemExit("Overpass 서버가 응답하지 않아요. 잠시 뒤 다시 실행하세요.")


def main():
    rows = []
    for part in PARTS:
        print("받는 중:", part)
        rows += parse_elements(fetch(part))
    rows.sort()
    FILE.write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), "utf-8")
    counts = {k: sum(1 for r in rows if r[0] == k) for k in ("parking", "toilet", "bus_stop")}
    print(f"저장: {FILE} — {counts}")


if __name__ == "__main__":
    main()
