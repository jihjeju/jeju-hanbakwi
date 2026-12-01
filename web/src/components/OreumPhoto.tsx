"use client";

// 오름 사진. 사진이 없거나(null) 불러오지 못하면 그 코스의 실제 길 모양 그림(shape)을, 그것도 없으면 초록 언덕 그림을 보여 줍니다.
// 사진 출처(저작자 · 라이선스)는 credit 이 있으면 마우스를 올렸을 때·화면 읽기 프로그램에 알려 주고,
// 상세 화면과 지도 말풍선에서는 글자로 보여 줍니다(PhotoCredit).
import { useState } from "react";
import type { ViaOreum } from "@/lib/types";
import { CourseShape } from "./CourseShape";

type Props = {
  url: string | null;
  name: string;
  credit?: string | null;
  shape?: [number, number][]; // 사진이 없을 때 그릴 코스 모양
  oreums?: ViaOreum[]; // 코스 모양 그림에 ▲ 로 표시할 오름
  showNames?: boolean; // 오름 이름도 적기(큰 그림)
  shapeLabel?: string; // 코스 이름 (코스 모양 그림의 설명)
  className?: string; // 크기·모서리는 부르는 쪽에서 정합니다
};

export function OreumPhoto({ url, name, credit, shape, oreums, showNames, shapeLabel, className = "" }: Props) {
  // "어떤 주소가 실패했는지"를 기억해 두면, 주소가 바뀔 때 따로 초기화하지 않아도 됩니다.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (url && failedUrl !== url) {
    return (
      <img
        src={url}
        alt={`${name} 사진`}
        title={credit ? `사진: ${credit}` : undefined}
        loading="lazy"
        onError={() => setFailedUrl(url)}
        className={`bg-primary-soft object-cover ${className}`}
      />
    );
  }

  if (shape && shape.length >= 2) {
    return (
      <CourseShape shape={shape} oreums={oreums} showNames={showNames} label={shapeLabel ?? name} className={className} />
    );
  }

  return (
    <div role="img" aria-label={`${name} (사진 없음)`} className={`flex items-end justify-center bg-primary-soft ${className}`}>
      {/* 초록 언덕 + 분화구 (색은 globals.css 토큰) */}
      <svg viewBox="0 0 64 40" className="w-3/4" aria-hidden="true">
        <path d="M2 40 Q12 14 24 9 Q32 5 40 9 Q52 14 62 40 Z" className="fill-primary" />
        <path d="M8 38 Q14 18 25 11 Q18 24 17 38 Z" className="fill-white/25" />
        <path d="M24 10 Q32 17 40 10 Q32 6 24 10 Z" className="fill-primary-dark" />
      </svg>
    </div>
  );
}

/** 사진 출처 한 줄: "사진: 저작자 · 라이선스" (원본 링크) */
export function PhotoCredit({ credit, sourceUrl }: { credit: string | null; sourceUrl: string | null }) {
  if (!credit) return null;
  return (
    <p className="text-xs text-muted">
      사진:{" "}
      {sourceUrl ? (
        <a href={sourceUrl} target="_blank" rel="noreferrer" className="underline">
          {credit}
        </a>
      ) : (
        credit
      )}
      {/* 위키미디어 사진은 저작자·라이선스만 적혀 있어 어디 사진인지 덧붙입니다(관광공사 사진은 출처 글에 이미 있음). */}
      {sourceUrl?.includes("wikimedia.org") && " (위키미디어 공용)"}
    </p>
  );
}
