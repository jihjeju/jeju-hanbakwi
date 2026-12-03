"""아트런 도형: 제주 아이콘을 한붓그리기 선으로 그린 것 (사람이 그림).

AI 가 좌표를 직접 만들면 길과 맞지 않아서, 도형은 미리 그려 두고 길에 맞추는 일만 프로그램이 합니다.
좌표는 0~100 칸(가로 x, 세로 y — 위쪽이 큼)에 그리고, 쓸 때 0~1 로 바꿉니다.
한 번에 이어 달릴 수 있게 모두 한 줄(끊김 없음)이고, 닫힌 도형은 처음 점으로 돌아옵니다.

도형을 더하려면 SHAPES 에 한 줄 더하고 make_artrun.py 를 다시 실행합니다.
"""

import math


def _circle(cx: float, cy: float, r: float, start_deg: float, end_deg: float, count: int) -> list[tuple[float, float]]:
    """원호 위의 점 count 개 (start → end 각도, 반시계가 +)"""
    return [
        (cx + r * math.cos(math.radians(start_deg + (end_deg - start_deg) * i / (count - 1))),
         cy + r * math.sin(math.radians(start_deg + (end_deg - start_deg) * i / (count - 1))))
        for i in range(count)
    ]


def _gyul():
    # 동그란 귤 몸통(꼭대기에서 시계 방향 한 바퀴) → 꼭지 → 잎사귀 한 장 → 꼭지로 돌아옴
    body = _circle(50, 42, 40, 90, -270, 20)
    leaf = [(50, 92), (60, 99), (72, 97), (63, 89), (50, 92), (50, 82)]
    return body + leaf


def _hallabong():
    # 한라봉: 몸통 위에 볼록한 꼭지(배꼽)
    body = _circle(50, 40, 38, 70, -250, 18)  # 오른쪽 위에서 시계 방향으로 왼쪽 위까지
    knob = [(38, 76), (37, 84), (42, 91), (50, 93), (58, 91), (63, 84), (62, 76)]
    return body + knob + [body[0]]


def _dongbaek():
    # 동백꽃: 꽃잎 다섯 장 (가운데에서 본 둥근 꽃잎)
    pts = []
    for i in range(41):
        t = 2 * math.pi * i / 40
        r = 24 + 24 * abs(math.cos(2.5 * t))
        pts.append((50 + r * math.cos(t + math.pi / 2), 50 + r * math.sin(t + math.pi / 2)))
    return pts


def _dolhareubang():
    # 돌하르방: 벙거지 모자 · 머리 · 넓은 몸 (앞에서 본 모습)
    return [
        (25, 0), (25, 40), (30, 50), (36, 53), (33, 62), (32, 70), (28, 74), (34, 77), (36, 86),
        (42, 94), (50, 97), (58, 94), (64, 86), (66, 77), (72, 74), (68, 70), (67, 62), (64, 53),
        (70, 50), (75, 40), (75, 0), (25, 0),
    ]


def _jorangmal():
    # 조랑말: 옆에서 본 모습 (머리는 왼쪽, 꼬리는 오른쪽)
    return [
        (24, 8), (24, 40), (18, 55), (8, 68), (3, 78), (10, 86), (18, 92), (22, 85), (30, 70),
        (38, 58), (75, 58), (88, 55), (97, 38), (90, 41), (84, 46), (82, 38), (82, 8), (74, 8),
        (74, 30), (34, 30), (34, 8), (24, 8),
    ]


def _dolgorae():
    # 남방큰돌고래: 왼쪽 주둥이 · 등지느러미 · 오른쪽 꼬리
    return [
        (5, 45), (15, 50), (25, 58), (45, 64), (52, 80), (60, 64), (78, 56), (90, 62), (96, 72),
        (89, 50), (96, 30), (90, 38), (78, 46), (60, 38), (46, 34), (36, 38), (38, 24), (28, 37),
        (15, 40), (5, 45),
    ]


def _hallasan():
    # 한라산: 넓은 산자락 · 꼭대기 백록담(움푹한 분화구)
    return [
        (0, 10), (25, 30), (40, 52), (45, 60), (48, 55), (52, 55), (55, 60), (60, 52), (75, 30),
        (100, 10), (0, 10),
    ]


def _taewak():
    # 해녀 테왁: 둥근 테왁(물에 띄우는 공) + 아래에 매단 망사리(그물 주머니)
    ball = _circle(50, 72, 22, -120, 240, 16)  # 왼쪽 아래에서 반시계로 한 바퀴
    bag = [(39, 53), (34, 30), (42, 12), (50, 6), (58, 12), (66, 30), (61, 53)]
    return ball + bag + [ball[0]]


def _pado():
    # 파도: 바닷가에 밀려오는 물결 세 번 (아래는 곧은 바닥)
    top = []
    for i in range(31):
        x = 100 * i / 30
        top.append((x, 50 + 18 * math.sin(2 * math.pi * x / 34)))
    return [(0, 15)] + top + [(100, 15), (0, 15)]


def _heart():
    # 하트: 제주를 사랑해요
    pts = []
    for i in range(33):
        t = 2 * math.pi * i / 32
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((50 + x * 3, 50 + y * 3))
    return pts


# key · 이름 · 찾는 단어들 · 선 (화면에 이 이름이 나옵니다)
_RAW = [
    ("gyul", "귤", ["귤", "감귤", "밀감", "오렌지"], _gyul()),
    ("hallabong", "한라봉", ["한라봉", "천혜향", "레드향"], _hallabong()),
    ("dongbaek", "동백", ["동백", "동백꽃", "꽃"], _dongbaek()),
    ("dolhareubang", "돌하르방", ["돌하르방", "하르방", "돌"], _dolhareubang()),
    ("jorangmal", "조랑말", ["조랑말", "말", "제주마"], _jorangmal()),
    ("dolgorae", "돌고래", ["돌고래", "남방큰돌고래", "고래"], _dolgorae()),
    ("hallasan", "한라산", ["한라산", "산", "백록담", "오름"], _hallasan()),
    ("taewak", "해녀 테왁", ["해녀", "테왁", "물질", "망사리"], _taewak()),
    ("pado", "파도", ["파도", "바다", "물결"], _pado()),
    ("heart", "하트", ["하트", "사랑", "love"], _heart()),
]


def _normalize(points) -> list[list[float]]:
    return [[round(x / 100, 4), round(y / 100, 4)] for x, y in points]


SHAPES: list[dict] = [{"key": k, "name": n, "words": w, "outline": _normalize(p)} for k, n, w, p in _RAW]


def find_shape(word: str) -> dict | None:
    """단어 → 도형. 이름·찾는 단어가 같으면 먼저, 없으면 단어가 들어 있는 것 (예: "감귤나무" → 귤)."""
    w = word.strip().lower()
    if not w:
        return None
    for s in SHAPES:
        if w == s["name"] or w in s["words"]:
            return s
    for s in SHAPES:
        if any(x in w for x in s["words"] if len(x) >= 2) or s["name"] in w:
            return s
    return None
