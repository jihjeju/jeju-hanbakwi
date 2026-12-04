// 앱 아이콘 그림: 초록 바탕에 흰 산(위쪽 줄 로고와 같은 lucide Mountain 모양).
// 그림 파일을 따로 두지 않고 next/og 의 ImageResponse 로 빌드할 때 PNG 를 만들어서, 브랜드 색을 바꾸면 아이콘도 같이 바뀝니다.
import { ImageResponse } from "next/og";
import { PWA_COLORS } from "./pwa";

/**
 * @param size 한 변 픽셀
 * @param maskable true 면 모서리를 둥글리지 않고 산을 작게(안드로이드가 가운데 80% 만 남기고 잘라도 보이게)
 */
export function appIconResponse(size: number, maskable = false): ImageResponse {
  const mountain = Math.round(size * (maskable ? 0.5 : 0.62));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: PWA_COLORS.primary,
          borderRadius: maskable ? 0 : Math.round(size * 0.22),
        }}
      >
        <svg width={mountain} height={mountain} viewBox="0 0 24 24">
          <path d="m8 3 4 8 5-5 5 15H2L8 3z" fill="#ffffff" stroke="#ffffff" strokeWidth={1.5} strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
