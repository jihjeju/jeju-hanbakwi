"use client";

// 코스 상세의 "별점 후기": 평균 별점·후기 수 → 내 후기(쓰기·고치기·지우기, 구글 로그인 필요) → 다른 사람 후기(최근 순)
// 상태는 hooks/useReviews.ts, 계산은 lib/review.ts. 한 사람은 한 코스에 후기 하나(다시 쓰면 고쳐짐).
import { useState } from "react";
import { Loader2, LogIn, Star } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useReviews } from "@/hooks/useReviews";
import { NICKNAME_MAX, REVIEW_BODY_MAX, reviewDate, starFill } from "@/lib/review";
import type { Review } from "@/lib/types";
import { btnOutline, btnPrimary, card } from "./ui";

/** 별 하나 (반 개는 왼쪽 반만 채움) */
function StarIcon({ fill, size }: { fill: "full" | "half" | "empty"; size: number }) {
  return (
    <span className="relative inline-block" style={{ width: size, height: size }}>
      <Star size={size} className="absolute inset-0 text-line" aria-hidden="true" />
      {fill !== "empty" && (
        <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: fill === "half" ? size / 2 : size }}>
          <Star size={size} className="fill-accent text-accent" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

/** 별 다섯 개로 별점 보여 주기 */
export function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`별점 ${rating}점`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <StarIcon key={i} fill={starFill(rating, i)} size={size} />
      ))}
    </span>
  );
}

/** 별점 고르기: 별의 왼쪽 반을 누르면 .5, 오른쪽 반을 누르면 정수. "0점" 단추도 있음 */
function StarPicker({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  const size = 32;
  return (
    <div className="flex items-center gap-3">
      <div className="flex" role="radiogroup" aria-label="별점 고르기 (0.5점 단위)">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="relative" style={{ width: size, height: size }}>
            <StarIcon fill={starFill(value ?? 0, i)} size={size} />
            {[i + 0.5, i + 1].map((v, half) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={value === v}
                aria-label={`${v}점`}
                onClick={() => onChange(v)}
                className={`absolute inset-y-0 ${half ? "right-0" : "left-0"} w-1/2 rounded focus-visible:outline-2`}
              />
            ))}
          </span>
        ))}
      </div>
      <button
        type="button"
        role="radio"
        aria-checked={value === 0}
        onClick={() => onChange(0)}
        className={`rounded-pill border px-2.5 py-0.5 text-xs ${value === 0 ? "border-primary text-primary" : "border-line text-muted"}`}
      >
        0점
      </button>
      <span className="min-w-12 text-lg font-extrabold">{value === null ? "" : `${value.toFixed(1)}점`}</span>
    </div>
  );
}

function ReviewItem({ review }: { review: Review }) {
  return (
    <li className="space-y-1 border-b border-line py-3 last:border-0">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Stars rating={review.rating} size={14} />
        <b>{review.rating.toFixed(1)}</b>
        <span className="font-semibold">{review.nickname}</span>
        {review.mine && <span className="rounded-pill bg-primary-soft px-2 text-xs text-primary">내 후기</span>}
        <span className="ml-auto text-xs text-muted">{reviewDate(review.updated_at)}</span>
      </div>
      {review.body && <p className="whitespace-pre-line text-sm leading-relaxed">{review.body}</p>}
    </li>
  );
}

function ReviewForm({
  mine,
  saving,
  error,
  onSave,
  onCancel,
}: {
  mine: Review | null;
  saving: boolean;
  error: string;
  onSave: (input: { rating: number; body: string; nickname: string }) => void;
  onCancel?: () => void;
}) {
  const [rating, setRating] = useState<number | null>(mine?.rating ?? null);
  const [body, setBody] = useState(mine?.body ?? "");
  const [nickname, setNickname] = useState(mine?.nickname ?? "");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (rating !== null) onSave({ rating, body, nickname });
      }}
    >
      <StarPicker value={rating} onChange={setRating} />
      <label className="block text-sm">
        <span className="text-muted">이름 (비우면 &lsquo;러너&rsquo;)</span>
        <input
          value={nickname}
          maxLength={NICKNAME_MAX}
          onChange={(e) => setNickname(e.target.value)}
          className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2"
          placeholder="예) 새별러너"
        />
      </label>
      <label className="block text-sm">
        <span className="text-muted">짧은 후기 (선택, {REVIEW_BODY_MAX}자까지)</span>
        <textarea
          value={body}
          maxLength={REVIEW_BODY_MAX}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2"
          placeholder="길 상태, 경치, 주차 같은 이야기를 남겨 주세요"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-hard">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={rating === null || saving} className={btnPrimary}>
          {saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {mine ? "고친 후기 저장" : "후기 남기기"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={btnOutline}>
            그만두기
          </button>
        )}
      </div>
      {rating === null && <p className="text-xs text-muted">별을 눌러 별점을 골라 주세요. 왼쪽 반은 0.5점이에요.</p>}
    </form>
  );
}

export function CourseReviews({ courseId }: { courseId: number }) {
  const auth = useAuth();
  const { list, loading, error, reload, save, remove, saving, saveError } = useReviews(courseId, auth.token);
  const [editing, setEditing] = useState(false);
  const mine = list?.mine ?? null;

  return (
    <section className={`${card} space-y-4 p-4`} aria-label="별점 후기">
      <h2 className="flex flex-wrap items-center gap-2 font-bold">
        별점 후기
        {list && list.review_count > 0 && list.rating_avg !== null && (
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <Stars rating={Math.round(list.rating_avg * 2) / 2} />
            {list.rating_avg.toFixed(1)}
            <span className="font-normal text-muted">({list.review_count}개)</span>
          </span>
        )}
      </h2>

      {/* 내 후기: 로그인 상태에 따라 로그인 단추 · 쓰기 · 고치기 */}
      <div className="rounded-xl bg-sand p-3">
        {auth.loading ? (
          <p className="text-sm text-muted">로그인 확인 중...</p>
        ) : !auth.token ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted">후기는 로그인하고 남길 수 있어요. (한 코스에 하나, 다시 쓰면 고쳐져요)</p>
            {auth.configured ? (
              <button type="button" onClick={() => void auth.signInWithGoogle()} className={btnPrimary}>
                <LogIn size={16} aria-hidden="true" /> 구글로 로그인하고 후기 쓰기
              </button>
            ) : (
              <span className="text-xs text-muted">후기 쓰기는 준비 중이에요. 다른 사람의 후기는 읽을 수 있어요.</span>
            )}
            {auth.canDevLogin && (
              <button type="button" onClick={auth.devSignIn} className={btnOutline}>
                로컬 테스트 로그인
              </button>
            )}
          </div>
        ) : mine && !editing ? (
          <div className="space-y-2">
            <ul>
              <ReviewItem review={mine} />
            </ul>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditing(true)} className={btnOutline}>
                고치기
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (window.confirm("내 후기를 지울까요? 되돌릴 수 없어요.")) void remove();
                }}
                className={btnOutline}
              >
                지우기
              </button>
              <button type="button" onClick={() => void auth.signOut()} className="ml-auto text-xs text-muted underline">
                로그아웃 ({auth.email})
              </button>
            </div>
            {saveError && (
              <p role="alert" className="text-sm text-hard">
                {saveError}
              </p>
            )}
          </div>
        ) : loading && !list ? (
          <p className="text-sm text-muted">내 후기를 확인하는 중...</p>
        ) : (
          <ReviewForm
            key={mine?.id ?? "new"}
            mine={mine}
            saving={saving}
            error={saveError}
            onSave={(input) => void save(input).then((ok) => ok && setEditing(false))}
            onCancel={mine ? () => setEditing(false) : undefined}
          />
        )}
      </div>

      {/* 모든 후기 (최근 순) */}
      {loading && !list ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" /> 후기를 불러오는 중이에요...
        </p>
      ) : error ? (
        <div role="alert" className="flex items-center gap-2 text-sm text-muted">
          후기를 불러오지 못했어요. {error}
          <button type="button" onClick={() => void reload()} className="underline">
            다시 시도
          </button>
        </div>
      ) : list && list.items.length === 0 ? (
        <p className="text-sm text-muted">아직 후기가 없어요. 첫 후기를 남겨 주세요!</p>
      ) : (
        <ul>{list?.items.map((r) => <ReviewItem key={r.id} review={r} />)}</ul>
      )}
    </section>
  );
}
