"use client";

// 오른쪽 위 동그란 프로필 버튼(누르면 말풍선 메뉴 → 프로필 수정 창)과, 처음 들어왔을 때 한 번 뜨는 인사 창.
// 인사 창: ① 로그인(구글 — 아직 준비 중) 또는 비회원으로 시작 ② 내 정보 입력(건너뛸 수 있음).
// 내 정보는 이 브라우저에만 저장(hooks/useProfile).
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useProfile } from "@/hooks/useProfile";
import { PROFILE_MENU } from "@/lib/brand";
import { JejuAvatar } from "./JejuAvatar";
import { ProfileForm } from "./ProfileForm";
import { ProfileMenu } from "./ProfileMenu";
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
    <div className="scrim fixed inset-0 z-[2000] flex items-end justify-center p-0 sm:items-center sm:p-4" onClick={onClose}>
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

/** 오른쪽 위 동그란 프로필 버튼 → 말풍선 메뉴(ProfileMenu) → "프로필 수정"을 고르면 가운데 창에서 고치기.
 *  메뉴는 바깥을 누르거나 Esc, 또는 Tab 으로 메뉴 밖으로 나가면 닫히고, Esc 로 닫으면 단추로 초점을 돌려줌. */
export function ProfileButton() {
  const { profile, saved, save } = useProfile();
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    // 열리면 첫 줄로 초점 (키보드로 바로 고를 수 있게)
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setMenu(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenu(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  return (
    <div
      ref={wrap}
      className="relative shrink-0"
      onBlur={(e) => menu && !wrap.current?.contains(e.relatedTarget as Node | null) && e.relatedTarget && setMenu(false)}
    >
      <button
        ref={button}
        type="button"
        onClick={() => setMenu((m) => !m)}
        aria-label="내 프로필"
        title="내 프로필"
        aria-haspopup="dialog"
        aria-expanded={menu}
        aria-controls="profile-menu"
        className={`grid size-8 shrink-0 place-items-center rounded-full border-2 md:size-9 ${saved || menu ? "border-primary" : "border-line hover:border-primary"}`}
      >
        {/* 고른 제주 그림(없으면 사람 모양) */}
        <JejuAvatar avatar={profile.avatar} className="size-full" />
      </button>
      {menu && (
        <div
          ref={panel}
          id="profile-menu"
          role="dialog"
          aria-label={PROFILE_MENU.title}
          className="absolute right-0 top-full z-[1500] mt-2.5 w-72 max-w-[calc(100vw-2rem)] rounded-card border border-line bg-surface p-2 shadow-xl"
        >
          {/* 말풍선 꼬리: 프로필 단추 가운데를 가리킴 */}
          <span aria-hidden="true" className="absolute -top-1.5 right-2.5 size-3 rotate-45 border-l border-t border-line bg-surface md:right-3" />
          <ProfileMenu
            onClose={() => setMenu(false)}
            onEdit={() => {
              setMenu(false);
              setEditing(true);
            }}
          />
        </div>
      )}
      {editing && (
        <Dialog title={PROFILE_MENU.edit} onClose={() => setEditing(false)}>
          <ProfileForm
            initial={profile}
            onSave={(p) => {
              save(p);
              setEditing(false);
            }}
          />
        </Dialog>
      )}
    </div>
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
