"use client";

// 내 정보 입력: 몸무게·평소 페이스(예상 시간·칼로리 계산), 러닝 수준·선호 거리(맞춤 추천), 성별·나이(선택).
// 처음 인사 창과 오른쪽 위 프로필 창에서 같이 씁니다. 계산은 lib/profile.ts.
import { useState } from "react";
import {
  AVATARS,
  BANDS,
  LEVELS,
  formatPace,
  parsePace,
  personalKcal,
  personalMinutes,
  type AvatarId,
  type Band,
  type Gender,
  type Level,
  type Profile,
} from "@/lib/profile";
import { formatMinutes } from "@/lib/course";
import { JejuAvatar } from "./JejuAvatar";
import { btnOutline, btnPrimary, chip } from "./ui";

const GENDERS: { value: Gender; label: string }[] = [
  { value: "none", label: "선택 안 함" },
  { value: "female", label: "여성" },
  { value: "male", label: "남성" },
];

const input = "w-24 rounded-pill border border-line bg-surface px-3 py-1.5 text-sm";

export function ProfileForm({
  initial,
  onSave,
  onSkip,
  saveLabel = "저장",
}: {
  initial: Profile;
  onSave: (p: Profile) => void;
  onSkip?: () => void;
  saveLabel?: string;
}) {
  const [weight, setWeight] = useState(String(initial.weightKg));
  const [pace, setPace] = useState(formatPace(initial.paceSec).replace("'", ":").replace('"', ""));
  const [age, setAge] = useState(initial.age === null ? "" : String(initial.age));
  const [gender, setGender] = useState<Gender>(initial.gender);
  const [level, setLevel] = useState<Level>(initial.level);
  const [band, setBand] = useState<Band>(initial.band);
  const [avatar, setAvatar] = useState<AvatarId | null>(initial.avatar);

  const weightKg = Number(weight);
  const paceSec = parsePace(pace);
  const ageNum = age.trim() === "" ? null : Number(age);
  const weightOk = Number.isFinite(weightKg) && weightKg >= 30 && weightKg <= 150;
  const ageOk = ageNum === null || (Number.isInteger(ageNum) && ageNum >= 10 && ageNum <= 90);
  const ok = weightOk && paceSec !== null && ageOk;
  const draft: Profile = { gender, age: ageOk ? ageNum : null, weightKg: weightOk ? weightKg : initial.weightKg, paceSec: paceSec ?? initial.paceSec, level, band, avatar };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSave(draft);
      }}
    >
      {/* 프로필 그림 12칸(6개씩 2줄): 맨 앞 "기본" 사람 모양 + 직접 그린 제주 그림 11개 */}
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-semibold">
          프로필 그림 <span className="font-normal text-muted">{`· ${AVATARS.find((a) => a.id === avatar)?.label ?? "기본"}`}</span>
        </legend>
        <div className="grid grid-cols-6 gap-1.5">
          {[{ id: null, label: "기본" }, ...AVATARS].map((a) => (
            <button
              key={a.id ?? "default"}
              type="button"
              aria-pressed={avatar === a.id}
              aria-label={a.label}
              title={a.label}
              onClick={() => setAvatar(a.id)}
              className={`mx-auto rounded-full p-0.5 transition-shadow ${avatar === a.id ? "ring-3 ring-primary" : "ring-1 ring-line hover:ring-primary"}`}
            >
              {/* 휴대폰 폭(375)에서도 한 줄에 6개 들어가게 작게 */}
              <JejuAvatar avatar={a.id} className="size-10 sm:size-12" />
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1 text-sm">
          <span className="block font-semibold">몸무게</span>
          <span className="flex items-center gap-1.5">
            <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className={input} aria-invalid={!weightOk} />
            kg
          </span>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-semibold">평소 페이스</span>
          <span className="flex items-center gap-1.5">
            <input value={pace} onChange={(e) => setPace(e.target.value)} placeholder="6:30" className={input} aria-invalid={paceSec === null} />
            /km
          </span>
        </label>
      </div>
      {!ok && <p className="text-xs text-hard">몸무게는 30~150kg, 페이스는 3:00~12:00(분:초), 나이는 10~90 사이로 적어 주세요.</p>}

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-semibold">러닝 수준</legend>
        <div className="flex flex-wrap gap-1.5">
          {LEVELS.map((l) => (
            <button key={l.value} type="button" aria-pressed={level === l.value} className={`${chip(level === l.value)} !px-3 !py-1.5 !text-xs`} onClick={() => setLevel(l.value)}>
              {l.label} <span className="opacity-70">· {l.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-1.5">
        <legend className="text-sm font-semibold">좋아하는 거리</legend>
        <div className="flex flex-wrap gap-1.5">
          {BANDS.map((b) => (
            <button key={b.value || "any"} type="button" aria-pressed={band === b.value} className={`${chip(band === b.value)} !px-3 !py-1.5 !text-xs`} onClick={() => setBand(b.value)}>
              {b.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-end gap-4">
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-semibold">
            성별 <span className="font-normal text-muted">(선택)</span>
          </legend>
          <div className="flex gap-1.5">
            {GENDERS.map((g) => (
              <button key={g.value} type="button" aria-pressed={gender === g.value} className={`${chip(gender === g.value)} !px-3 !py-1.5 !text-xs`} onClick={() => setGender(g.value)}>
                {g.label}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="space-y-1 text-sm">
          <span className="block font-semibold">
            나이 <span className="font-normal text-muted">(선택)</span>
          </span>
          <input inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} className={input} aria-invalid={!ageOk} />
        </label>
      </div>

      <p className="rounded-card bg-primary-soft px-3 py-2 text-xs text-ink">
        예) 5km · 오르막 100m 코스 → <b>{formatMinutes(personalMinutes(5000, 100, draft))}</b> · <b>{personalKcal(5000, draft)}kcal</b>
        <span className="block text-muted">계산에는 몸무게·페이스만 써요. 내 정보는 이 기기(브라우저)에만 저장돼요.</span>
      </p>

      <div className="flex gap-2">
        <button type="submit" disabled={!ok} className={`${btnPrimary} disabled:opacity-50`}>
          {saveLabel}
        </button>
        {onSkip && (
          <button type="button" onClick={onSkip} className={btnOutline}>
            건너뛰기
          </button>
        )}
      </div>
    </form>
  );
}
