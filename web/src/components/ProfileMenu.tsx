"use client";

// 프로필 단추를 누르면 뜨는 말풍선 메뉴의 내용.
// 새 기능을 만들지 않고 이미 있는 것만 모아 둡니다: 프로필 수정 · 다크 모드 · 내 코스 · 내 맞춤 추천 · 기준 안내 · 친구에게 알리기.
// 열고 닫기(바깥 누르기 · Esc · 말풍선 위치)는 ProfileDialogs 의 ProfileButton 이 맡습니다.
import { ChevronRight, Download, Heart, Info, LogIn, LogOut, Moon, Pencil, Share2, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useCourseMarks } from "@/hooks/useCourseMarks";
import { useMe } from "@/hooks/useMe";
import { useProfile } from "@/hooks/useProfile";
import { ADMIN, APP_DOWNLOAD, PROFILE_MENU as T } from "@/lib/brand";
import { copyText } from "@/lib/clipboard";
import { myCoursesHref, siteShareData } from "@/lib/courseMarks";
import { AVATARS, BANDS, profileSummary, recommendedFilters, recommendedHref } from "@/lib/profile";
import { useAuth } from "./AuthProvider";
import { JejuAvatar } from "./JejuAvatar";
import { ThemeToggle } from "./ThemeToggle";

// 한 줄을 넉넉하게(손가락으로 누르기 쉽게), 이름은 진하게 · 설명은 한 단계 작게
const row = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-sand focus-visible:bg-sand";
const icon = "grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary";

/** 아이콘 + 이름(+ 작은 설명) + 오른쪽 내용 한 줄 */
function Line({ Icon, label, hint, right }: { Icon: typeof Heart; label: string; hint?: string; right?: React.ReactNode }) {
  return (
    <>
      <span className={icon}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-ink">{label}</span>
        {hint && <span className="block truncate text-xs font-medium text-muted">{hint}</span>}
      </span>
      {right ?? <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted" />}
    </>
  );
}

export function ProfileMenu({ onEdit, onClose }: { onEdit: () => void; onClose: () => void }) {
  const { profile, saved } = useProfile();
  const { marks } = useCourseMarks();
  // 관리자로 로그인했을 때만 "관리자 화면" 줄을 보임(막는 일은 서버가 함)
  const auth = useAuth();
  const { me } = useMe(auth.token);
  const [note, setNote] = useState("");
  // 안드로이드 앱(이 사이트를 여는 앱) 안이면 window.Capacitor 가 있음 — 메뉴는 열 때만 그려져서 서버 화면과 어긋나지 않음
  const inApp = typeof window !== "undefined" && Boolean((window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
  const avatarLabel = AVATARS.find((a) => a.id === profile.avatar)?.label;
  const rec = recommendedFilters(profile);
  const recHint = [rec.band && BANDS.find((b) => b.value === rec.band)?.label, rec.difficulty].filter(Boolean).join(" · ");

  async function share() {
    const data = siteShareData(window.location.origin);
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
    } catch (e) {
      // 공유창을 닫은 것(AbortError)은 문제가 아님
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
    setNote((await copyText(`${data.text}\n${data.url}`)) ? T.copied : `${T.copyFailed}: ${data.url}`);
  }

  return (
    <div className="space-y-1">
      {/* 머리: 그림 · 이름 · 내 정보 요약 */}
      <div className="mb-1 flex items-center gap-3 border-b border-line px-3 pb-3 pt-1">
        <JejuAvatar avatar={profile.avatar} className="size-12" />
        <div className="min-w-0">
          <p className="font-bold">
            {auth.token ? T.member : T.guest}
            {avatarLabel && <span className="ml-1.5 text-xs font-semibold text-primary">{avatarLabel}</span>}
          </p>
          <p className="truncate text-xs text-muted">{saved ? profileSummary(profile) : "기본값(65kg · 6'30\")으로 계산 중"}</p>
          {auth.email && <p className="truncate text-[11px] text-muted">{auth.email}</p>}
          {!auth.configured && <p className="text-[11px] text-muted">{T.soon}</p>}
        </div>
      </div>
      {/* 구글 로그인 · 로그아웃 (로그인은 후기 쓰기 · 관리자 확인에만 씀. 내 정보는 이 브라우저에만 저장) */}
      {auth.configured &&
        (auth.loading ? (
          <p className="px-3 py-2 text-xs text-muted">{T.checking}</p>
        ) : auth.token ? (
          <button type="button" onClick={() => void auth.signOut()} className={row}>
            <Line Icon={LogOut} label={T.signOut} right={<span />} />
          </button>
        ) : (
          <button type="button" onClick={() => void auth.signInWithGoogle()} className={row}>
            <Line Icon={LogIn} label={T.signIn} hint={T.signInHint} />
          </button>
        ))}
      {/* 자주 쓰는 것을 위로: 내 코스 · 내 맞춤 추천 */}
      <Link href={myCoursesHref(marks)} onClick={onClose} className={row}>
        <Line
          Icon={Heart}
          label={T.mine}
          right={
            <span className="flex shrink-0 items-center gap-1 text-xs font-bold">
              <span className="rounded-pill bg-hard/10 px-2 py-0.5 text-hard">
                ♥ <span className="sr-only">즐겨찾기</span>
                {marks.fav.length}
              </span>
              <span className="rounded-pill bg-primary-soft px-2 py-0.5 text-primary-dark">
                ✓ <span className="sr-only">완주</span>
                {marks.ran.length}
              </span>
            </span>
          }
        />
      </Link>
      {saved ? (
        <Link href={recommendedHref(profile)} onClick={onClose} className={row}>
          <Line Icon={Sparkles} label={T.recommend} hint={recHint} />
        </Link>
      ) : (
        // 아직 내 정보가 없으면 추천할 근거가 없어서 프로필 수정으로 보냄
        <button type="button" onClick={onEdit} className={row}>
          <Line Icon={Sparkles} label={T.recommend} hint={T.recommendHint} />
        </button>
      )}
      <hr className="mx-3 border-line" />
      <button type="button" onClick={onEdit} className={row}>
        <Line Icon={Pencil} label={T.edit} hint={T.editHint} />
      </button>
      <button type="button" onClick={share} className={row}>
        <Line Icon={Share2} label={T.share} />
      </button>
      {/* 안드로이드 앱 받기 (이미 그 앱 안에서 보고 있으면 숨김) */}
      {!inApp && (
        <a href={APP_DOWNLOAD.href} download={APP_DOWNLOAD.fileName} onClick={onClose} className={row}>
          <Line Icon={Download} label={APP_DOWNLOAD.label} hint={APP_DOWNLOAD.hint} />
        </a>
      )}
      {/* 다크 모드(맨 아래 기준 안내 바로 위): 바탕을 달리해 메뉴 줄과 구분. 줄 전체가 아니라 스위치만 누름 (스위치가 이름 "다크 모드"를 가짐) */}
      <div className="my-1 flex items-center gap-3 rounded-lg bg-sand px-3 py-2.5">
        <Line Icon={Moon} label={T.dark} right={<ThemeToggle />} />
      </div>
      <Link href="/about" onClick={onClose} className={row}>
        <Line Icon={Info} label={T.about} hint={T.aboutHint} />
      </Link>
      {me?.is_admin && (
        <Link href="/admin" onClick={onClose} className={row}>
          <Line Icon={ShieldCheck} label={ADMIN.menu} hint={ADMIN.menuHint} />
        </Link>
      )}
      {note && (
        <p role="status" className="break-all px-2.5 text-xs text-muted">
          {note}
        </p>
      )}
    </div>
  );
}
