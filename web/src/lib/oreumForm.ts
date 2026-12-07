// 관리자 오름 입력 칸 → 서버에 보낼 값. 순수 함수라 화면 없이 테스트합니다(oreumForm.test.ts).
// 서버(services/admin.py)도 똑같이 검사합니다. 여기서 먼저 보는 것은 보내기 전에 바로 알려 주려는 것뿐입니다.

import type { AdminOreum, AdminOreumInput, OreumKind } from "./types";

// 제주 섬(우도·가파도 포함)을 넉넉히 감싸는 네모 — 서버와 같은 값
export const JEJU_BOUNDS = { lat: [33.1, 33.6], lng: [126.1, 127.0] } as const;
export const OUTSIDE_JEJU = "제주 안의 위치가 아니에요. 위도 33.1~33.6, 경도 126.1~127.0 사이로 적어 주세요.";
export const OREUM_KINDS: { value: OreumKind; label: string }[] = [
  { value: "peak", label: "봉우리" },
  { value: "volcano", label: "화산(분화구)" },
  { value: "hill", label: "언덕" },
];

/** 입력 칸은 모두 글자로 받습니다(빈칸 = 값 없음). */
export type OreumFormValues = {
  name: string;
  name_en: string;
  lat: string;
  lng: string;
  ele: string;
  kind: OreumKind;
  image_url: string;
  image_credit: string;
  image_source_url: string;
};

export function formValuesOf(o?: AdminOreum | null): OreumFormValues {
  return {
    name: o?.name ?? "",
    name_en: o?.name_en ?? "",
    lat: o ? String(o.lat) : "",
    lng: o ? String(o.lng) : "",
    ele: o?.ele != null ? String(o.ele) : "",
    kind: o?.kind ?? "peak",
    image_url: o?.image_url ?? "",
    image_credit: o?.image_credit ?? "",
    image_source_url: o?.image_source_url ?? "",
  };
}

const textOrNull = (v: string) => v.trim() || null;

/** 검사하고 서버 모양으로 바꿉니다. 문제가 있으면 { error } — 화면은 그 글을 그대로 보여 줌. */
export function checkOreumForm(v: OreumFormValues): { input: AdminOreumInput; error?: undefined } | { error: string } {
  const name = v.name.trim();
  if (!name) return { error: "이름을 적어 주세요." };
  if (name.length > 40) return { error: "이름은 40자까지 적을 수 있어요." };
  if (!v.lat.trim()) return { error: "위도를 적어 주세요." };
  if (!v.lng.trim()) return { error: "경도를 적어 주세요." };
  const lat = Number(v.lat);
  const lng = Number(v.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { error: "위도·경도는 숫자로 적어 주세요. (예: 33.3663)" };
  if (lat < JEJU_BOUNDS.lat[0] || lat > JEJU_BOUNDS.lat[1] || lng < JEJU_BOUNDS.lng[0] || lng > JEJU_BOUNDS.lng[1]) {
    return { error: OUTSIDE_JEJU };
  }
  let ele: number | null = null;
  if (v.ele.trim()) {
    ele = Number(v.ele);
    if (!Number.isFinite(ele) || ele < 0 || ele > 2000) return { error: "높이는 0~2000m 사이 숫자로 적어 주세요." };
  }
  for (const [label, url] of [["사진 주소", v.image_url], ["사진 원본 주소", v.image_source_url]] as const) {
    if (url.trim() && !url.trim().startsWith("https://")) return { error: `${label}는 https:// 로 시작해야 해요.` };
  }
  if (v.image_credit.trim().length > 200) return { error: "사진 출처는 200자까지 적을 수 있어요." };
  return {
    input: {
      name,
      name_en: textOrNull(v.name_en),
      lat,
      lng,
      ele: ele === null ? null : Math.round(ele),
      kind: v.kind,
      image_url: textOrNull(v.image_url),
      image_credit: textOrNull(v.image_credit),
      image_source_url: textOrNull(v.image_source_url),
    },
  };
}

/** 수정할 때는 바뀐 칸만 보냅니다(서버도 "보낸 칸만" 고침). 바뀐 것이 없으면 빈 객체. */
export function changedFields(before: AdminOreum, input: AdminOreumInput): AdminOreumInput {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (before[key as keyof AdminOreum] !== value) out[key] = value;
  }
  return out as AdminOreumInput;
}
