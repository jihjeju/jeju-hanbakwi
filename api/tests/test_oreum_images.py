"""오름 사진 고르기 규칙 (sync_oreum_images.py). 인터넷 없이 이름 맞추기만 확인합니다."""

from sync_oreum_images import tour_title_matches


def test_same_name_matches():
    assert tour_title_matches("거문오름", "거문오름")
    assert tour_title_matches("안돌오름", "안돌오름 비밀의 숲")
    assert tour_title_matches("서우봉", "함덕 서우봉해변")       # 앞에 띄어쓰기는 괜찮음
    assert tour_title_matches("단산", "단산(바굼지오름)")


def test_name_inside_other_name_is_rejected():
    assert not tour_title_matches("돌오름", "안돌오름 비밀의 숲")
    assert not tour_title_matches("물오름", "정물오름")
    assert not tour_title_matches("만세동산", "조천만세동산 성역화 공원")


def test_name_without_mountain_suffix_needs_oreum():
    assert not tour_title_matches("사려니", "사려니숲길")
    assert tour_title_matches("사려니", "사려니오름 가는 길")
