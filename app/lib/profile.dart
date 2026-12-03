// 내 정보(개인 맞춤): 몸무게·평소 페이스로 예상 시간과 칼로리를 다시 계산하고, 러닝 수준·선호 거리로 코스를 추천합니다.
// 로그인 없이 이 휴대폰에만 저장합니다. 웹 lib/profile.ts 와 같은 규칙·같은 결과(test/profile_test.dart).
// 기본값은 서버 계산과 같음: 1km 6분 30초 + 오르막 20m 마다 1분, 65kg × km × 1.036.
import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

enum Gender { none, female, male }

enum Level { beginner, intermediate, advanced }

class Profile {
  const Profile({this.gender = Gender.none, this.age, this.weightKg = 65, this.paceSec = 390, this.level = Level.intermediate, this.band = '', this.avatar});

  final Gender gender; // 선택 (계산에는 쓰지 않음)
  final int? age; // 선택 (계산에는 쓰지 않음)
  final double weightKg; // 칼로리 계산
  final int paceSec; // 평소 1km 에 걸리는 초 — 예상 시간 계산
  final Level level; // 러닝 수준 — 추천 난이도
  final String band; // 선호 거리 칩('' = 상관없음)
  final String? avatar; // 프로필 그림 이름(avatarChoices) — 고르기 전에는 null(사람 모양)

  Map<String, Object?> toJson() =>
      {'gender': gender.name, 'age': age, 'weightKg': weightKg, 'paceSec': paceSec, 'level': level.name, 'band': band, 'avatar': avatar};
}

const defaultProfile = Profile();

const levelLabels = {Level.beginner: ('입문', '쉬움 코스 추천'), Level.intermediate: ('중급', '보통 코스 추천'), Level.advanced: ('상급', '어려움 코스 추천')};
const bandChoices = [('', '상관없음'), ('0-3', '~3km'), ('3-5', '3~5km'), ('5-10', '5~10km'), ('10-', '10km~')];
/// 프로필 그림: 직접 그린 제주 일러스트 11개 (고르기 칸은 여기에 "기본" 사람 모양을 더해 12칸 = 6개씩 2줄) (그림은 widgets/jeju_avatar.dart, 웹 lib/profile.ts AVATARS 와 같은 이름)
const avatarChoices = [
  ('dolharubang', '돌하르방'),
  ('hallabong', '한라봉'),
  ('tangerine', '감귤'),
  ('haenyeo', '해녀'),
  ('pony', '조랑말'),
  ('camellia', '동백꽃'),
  ('hallasan', '한라산'),
  ('seongsan', '성산일출봉'),
  ('canola', '유채꽃'),
  ('dolphin', '남방큰돌고래'),
  ('blackpig', '흑돼지'),
];

/// 메뉴 머리의 한 줄 요약: "65kg · 6'30\"/km · 중급" (웹 profileSummary 와 같음)
String profileSummary(Profile p) =>
    '${p.weightKg % 1 == 0 ? p.weightKg.round() : p.weightKg}kg · ${formatPace(p.paceSec)}/km · ${levelLabels[p.level]!.$1}';

/// 그림 이름 → 보이는 이름 (모르면 null)
String? avatarLabel(String? id) => avatarChoices.where((a) => a.$1 == id).firstOrNull?.$2;

const genderLabels = {Gender.none: '선택 안 함', Gender.female: '여성', Gender.male: '남성'};

const _basePaceSec = 390;

/// 저장한 글(JSON)을 내 정보로 — 없거나 이상한 값은 기본값
Profile parseProfile(String? raw) {
  if (raw == null || raw.isEmpty) return defaultProfile;
  try {
    final v = jsonDecode(raw);
    if (v is! Map) return defaultProfile;
    num? inRange(Object? x, num lo, num hi) => x is num && x >= lo && x <= hi ? x : null;
    final age = inRange(v['age'], 10, 90);
    return Profile(
      gender: Gender.values.firstWhere((g) => g.name == v['gender'], orElse: () => Gender.none),
      age: age is int ? age : null,
      weightKg: (inRange(v['weightKg'], 30, 150) ?? defaultProfile.weightKg).toDouble(),
      paceSec: (inRange(v['paceSec'], 180, 720) ?? defaultProfile.paceSec).round(),
      level: Level.values.firstWhere((l) => l.name == v['level'], orElse: () => Level.intermediate),
      band: bandChoices.any((b) => b.$1 == v['band']) ? v['band'] as String : '',
      avatar: v['avatar'] is String && avatarLabel(v['avatar'] as String) != null ? v['avatar'] as String : null,
    );
  } on FormatException {
    return defaultProfile;
  }
}

/// 내 페이스로 예상 시간(분): 거리 × 페이스 + 오르막 덤(내 페이스가 느리면 덤도 그만큼 길게)
int personalMinutes(int distanceM, int ascentM, Profile p) =>
    (distanceM / 1000 * (p.paceSec / 60) + ascentM / 20 * (p.paceSec / _basePaceSec)).round();

/// 내 몸무게로 칼로리: 몸무게 × 거리(km) × 1.036
int personalKcal(int distanceM, Profile p) => (p.weightKg * distanceM / 1000 * 1.036).round();

/// 6'30" 처럼 페이스 글
String formatPace(int sec) => "${sec ~/ 60}'${(sec % 60).toString().padLeft(2, '0')}\"";

/// "6:30", "6'30", "6분 30초", "6" 같은 글을 초로 (모르면 null)
int? parsePace(String text) {
  final m = RegExp(r'''^(\d{1,2})(?:\s*[:'분]\s*(\d{1,2}))?\s*(?:초|")?$''').firstMatch(text.trim());
  if (m == null) return null;
  final s = int.parse(m.group(2) ?? '0');
  final sec = int.parse(m.group(1)!) * 60 + s;
  return s < 60 && sec >= 180 && sec <= 720 ? sec : null;
}

/// 내 맞춤 추천 조건: 선호 거리 + 러닝 수준에 맞는 난이도
({String band, String difficulty}) recommendedFilters(Profile p) =>
    (band: p.band, difficulty: switch (p.level) { Level.beginner => '쉬움', Level.advanced => '어려움', Level.intermediate => '보통' });

/// 내 정보를 저장하는 곳 (+ 처음 인사를 봤는지)
abstract class ProfileStore {
  Future<({Profile profile, bool saved, bool welcomed})> load();
  Future<void> save(Profile p);
  Future<void> markWelcomed();
}

/// 휴대폰에 저장 (앱을 껐다 켜도 남음). 저장이 안 되면 조용히 넘어갑니다.
class PrefsProfileStore implements ProfileStore {
  static const _key = 'profile', _welcomed = 'welcomed';

  @override
  Future<({Profile profile, bool saved, bool welcomed})> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_key);
      return (profile: parseProfile(raw), saved: raw != null, welcomed: prefs.getBool(_welcomed) ?? false);
    } catch (_) {
      return (profile: defaultProfile, saved: false, welcomed: true); // 저장소를 못 쓰면 인사 화면 없이
    }
  }

  @override
  Future<void> save(Profile p) async {
    try {
      await (await SharedPreferences.getInstance()).setString(_key, jsonEncode(p.toJson()));
    } catch (_) {}
  }

  @override
  Future<void> markWelcomed() async {
    try {
      await (await SharedPreferences.getInstance()).setBool(_welcomed, true);
    } catch (_) {}
  }
}

/// 메모리에만 (테스트용)
class MemoryProfileStore implements ProfileStore {
  MemoryProfileStore({this.profile = defaultProfile, this.saved = false, this.welcomed = true});
  Profile profile;
  bool saved;
  bool welcomed;

  @override
  Future<({Profile profile, bool saved, bool welcomed})> load() async => (profile: profile, saved: saved, welcomed: welcomed);

  @override
  Future<void> save(Profile p) async {
    profile = p;
    saved = true;
  }

  @override
  Future<void> markWelcomed() async => welcomed = true;
}
