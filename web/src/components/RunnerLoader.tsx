// 불러오는 중 표시: 초록 사람이 오른쪽을 보고 제자리에서 뜁니다(빙글빙글 도는 동그라미 대신, 러닝 앱다운 모양으로).
// 앱 widgets/runner_loader.dart 와 같은 그림(64×68 판, 같은 관절 자리). 움직임은 globals.css 의 runner-* —
// CSS 로 움직이는 이유: 페이지를 옮길 때 뜨는 loading.tsx 는 자바스크립트가 돌기 전에도 보여야 해서.

/** 허벅지 → 무릎 아래(정강이). 아래로 곧게 그려 두고 CSS 가 엉덩이·무릎을 축으로 돌림 */
function Leg({ side }: { side: "a" | "b" }) {
  return (
    <g className={`runner-thigh runner-${side}`}>
      <line x1="29" y1="37" x2="29" y2="49" />
      <g className={`runner-shin runner-${side}`}>
        <line x1="29" y1="49" x2="29" y2="61" />
      </g>
    </g>
  );
}

/** 윗팔 → 아래팔(팔꿈치를 앞으로 80° 접은 채). 어깨를 축으로 흔듦 */
function Arm({ side }: { side: "a" | "b" }) {
  return (
    <g className={`runner-arm runner-${side}`}>
      <line x1="35" y1="21" x2="35" y2="31" />
      <line x1="35" y1="31" x2="35" y2="40" transform="rotate(-80 35 31)" />
    </g>
  );
}

export function RunnerLoader({ size = 48 }: { size?: number }) {
  return (
    <svg
      className="runner text-primary"
      width={Math.round((size * 64) / 68)}
      height={size}
      viewBox="0 0 64 68"
      fill="none"
      stroke="currentColor"
      strokeWidth={4.5}
      strokeLinecap="round"
      aria-hidden="true"
    >
      {/* 땅: 점선이 왼쪽으로 흘러 러닝머신 위를 달리는 것처럼 */}
      <line className="runner-ground" x1="6" y1="65" x2="58" y2="65" />
      <g className="runner-body">
        {/* 뒤쪽 팔다리는 옅게 먼저, 몸통·머리, 앞쪽 팔다리는 진하게 나중에 */}
        <g opacity={0.45}>
          <Leg side="b" />
          <Arm side="b" />
        </g>
        <line x1="36" y1="19" x2="29" y2="37" strokeWidth={5.5} />
        <circle cx="39" cy="10" r="6" fill="currentColor" stroke="none" />
        <Leg side="a" />
        <Arm side="a" />
      </g>
    </svg>
  );
}
