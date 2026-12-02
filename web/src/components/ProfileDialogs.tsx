"use client";

// 오른쪽 위 동그란 프로필 버튼(누르면 내 정보 보기·고치기 창)과, 처음 들어왔을 때 한 번 뜨는 인사 창.
// 인사 창: ① 로그인(구글 — 아직 준비 중) 또는 비회원으로 시작 ② 내 정보 입력(건너뛸 수 있음).
// 내 정보는 이 브라우저에만 저장(hooks/useProfile).
import { UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useProfile } from "@/hooks/useProfile";
import { BANDS, LEVELS, formatPace } from "@/lib/profile";
import { ProfileForm } from "./ProfileForm";
import { btnOutline, btnPrimary } from "./ui";

/** 화면 가운데 창 (바깥을 누르거나 Esc 로 닫힘).
 *  위쪽 줄(헤더)은 흐림 효과(backdrop-blur) 때문에 그 안의 fixed 가 헤더 안에 갇혀서, 창은 body 에 바로 그립니다(createPortal). */
function Dialog({ title, onClose, children }: { title: string; onClose?: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-card bg-surface p-5 shadow-xl sm:rounded-card"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{title}</h2>
          {onClose && (
            <button type="button" onClick={onClose} aria-label="닫기" className="grid size-8 place-items-center rounded-full hover:bg-sand">
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** 오른쪽 위 동그란 프로필 버튼 → 내 정보 보기·고치기 */
export function ProfileButton() {
  const { profile, saved, save } = useProfile();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const close = () => {
    setOpen(false);
    setEditing(false);
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="내 프로필"
        title="내 프로필"
        className={`grid size-8 place-items-center rounded-full border md:size-9 ${saved ? "border-primary bg-primary text-white" : "border-line bg-surface text-muted hover:border-primary"}`}
      >
        <UserRound size={18} aria-hidden="true" />
      </button>
      {open && (
        <Dialog title="내 프로필" onClose={close}>
          {editing ? (
            <ProfileForm
              initial={profile}
              onSave={(p) => {
                save(p);
                setEditing(false);
              }}
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
                  <UserRound size={28} aria-hidden="true" />
                </span>
                <div>
                  <p className="font-bold">비회원</p>
                  <p className="text-xs text-muted">로그인(구글)은 준비 중이에요. 내 정보는 이 브라우저에만 저장돼요.</p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                {[
                  ["몸무게", `${profile.weightKg}kg`],
                  ["평소 페이스", `${formatPace(profile.paceSec)} /km`],
                  ["러닝 수준", LEVELS.find((l) => l.value === profile.level)?.label ?? ""],
                  ["좋아하는 거리", BANDS.find((b) => b.value === profile.band)?.label ?? ""],
                  ["성별", { none: "선택 안 함", female: "여성", male: "남성" }[profile.gender]],
                  ["나이", profile.age === null ? "선택 안 함" : `${profile.age}세`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-card border border-line px-3 py-2">
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              {!saved && <p className="text-xs text-muted">아직 기본값(65kg · 6&apos;30&quot;)으로 계산하고 있어요.</p>}
              <button type="button" onClick={() => setEditing(true)} className={btnPrimary}>
                프로필 고치기
              </button>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}

/** 처음 들어왔을 때 한 번: 로그인 또는 비회원으로 시작 → 내 정보 입력 */
export function WelcomeDialog() {
  const { profile, welcomed, save, markWelcomed } = useProfile();
  const [step, setStep] = useState<"start" | "profile">("start");
  if (welcomed) return null;
  return (
    <Dialog title={step === "start" ? "제주오름에 오신 걸 환영해요" : "나에게 맞춰 계산할게요"}>
      {step === "start" ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">몸무게와 페이스를 알려 주시면 코스마다 내 예상 시간과 칼로리를 보여 드려요.</p>
          <button type="button" disabled className={`${btnOutline} w-full cursor-not-allowed opacity-60`} title="준비 중이에요">
            Google 로 계속하기 <span className="text-xs">(준비 중)</span>
          </button>
          <button type="button" onClick={() => setStep("profile")} className={`${btnPrimary} w-full`}>
            비회원으로 시작
          </button>
        </div>
      ) : (
        <ProfileForm
          initial={profile}
          saveLabel="저장하고 시작"
          onSave={(p) => {
            save(p);
            markWelcomed();
          }}
          onSkip={markWelcomed}
        />
      )}
    </Dialog>
  );
}
