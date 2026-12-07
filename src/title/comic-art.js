// 그림 만화(painted-comic.js)에 쓰는, 첫 화면 일러스트에 없는 것들을 새로 그린 SVG.
// 일러스트처럼 둥글고 반들반들한 3D 장난감 느낌: 방사형 그라데이션 + 하얀 하이라이트 + 부드러운 그림자.
// 모두 문자열(SVG 마크업)로 돌려주며, id 가 겹치지 않게 앞머리(p)를 받습니다.

// 악령: 보랏빛 연기 덩어리, 노랗게 이글거리는 눈
export function spiritSvg(p = 'sp') {
  return `<svg viewBox="0 0 140 130" class="art-spirit" aria-hidden="true">
  <defs>
    <radialGradient id="${p}b" cx="45%" cy="38%" r="70%">
      <stop offset="0" stop-color="#7a3ec4"/><stop offset="0.55" stop-color="#3b1366"/><stop offset="1" stop-color="#16052b"/>
    </radialGradient>
    <radialGradient id="${p}e" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#fffbd0"/><stop offset="0.45" stop-color="#ffd23a"/><stop offset="1" stop-color="#ff4a1a"/>
    </radialGradient>
    <filter id="${p}g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="${p}s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.4"/></filter>
  </defs>
  <path d="M70 12c26 0 46 20 46 46 0 14-5 22-2 34 3 10 14 14 10 22-5 8-18 0-24 6-6 7-10 12-20 10-9-2-10-10-18-10s-12 9-21 6c-9-3-6-12-13-16-8-5-20 0-21-9-1-8 11-11 12-22 1-10-6-14-6-27 2-23 24-40 57-40z" fill="#c890ff" opacity="0.55" filter="url(#${p}g)"/>
  <path d="M70 12c26 0 46 20 46 46 0 14-5 22-2 34 3 10 14 14 10 22-5 8-18 0-24 6-6 7-10 12-20 10-9-2-10-10-18-10s-12 9-21 6c-9-3-6-12-13-16-8-5-20 0-21-9-1-8 11-11 12-22 1-10-6-14-6-27 2-23 24-40 57-40z" fill="url(#${p}b)" filter="url(#${p}s)"/>
  <ellipse cx="52" cy="34" rx="16" ry="8" fill="#fff" opacity="0.22" transform="rotate(-20 52 34)"/>
  <ellipse cx="50" cy="60" rx="15" ry="9" fill="#ff7a1a" opacity="0.7" filter="url(#${p}g)"/>
  <ellipse cx="90" cy="60" rx="15" ry="9" fill="#ff7a1a" opacity="0.7" filter="url(#${p}g)"/>
  <path d="M38 52l26 9-4 8c-11 0-19-6-22-17z" fill="url(#${p}e)"/>
  <path d="M102 52l-26 9 4 8c11 0 19-6 22-17z" fill="url(#${p}e)"/>
  <path d="M52 86q18-12 36 0-5 9-18 9t-18-9z" fill="#12021f"/>
  <path d="M56 86l4 5 4-5 4 5 4-5 4 5 4-5" fill="none" stroke="#f3e6ff" stroke-width="2" stroke-linejoin="round" opacity="0.9"/>
</svg>`;
}

// 한라산 얼굴: 웃는 얼굴(happy)과 화난 얼굴(angry)을 한 그림 안에 겹쳐 두고 CSS 로 바꿈
export function faceSvg(p = 'fc') {
  return `<svg viewBox="0 0 200 110" class="art-face" aria-hidden="true">
  <defs>
    <radialGradient id="${p}w" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e7dcf5"/></radialGradient>
    <radialGradient id="${p}r" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#fff2a0"/><stop offset="0.5" stop-color="#ff8a1a"/><stop offset="1" stop-color="#d0201a"/></radialGradient>
    <radialGradient id="${p}c" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff8aa8" stop-opacity="0.85"/><stop offset="1" stop-color="#ff8aa8" stop-opacity="0"/></radialGradient>
    <linearGradient id="${p}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a1010"/><stop offset="1" stop-color="#1a0408"/></linearGradient>
    <radialGradient id="${p}l" cx="50%" cy="80%" r="60%"><stop offset="0" stop-color="#ffe680"/><stop offset="1" stop-color="#ff5a0a"/></radialGradient>
    <filter id="${p}soft"><feGaussianBlur stdDeviation="0.8"/></filter>
    <filter id="${p}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
  </defs>
  <g class="happy" filter="url(#${p}soft)">
    <ellipse cx="40" cy="78" rx="18" ry="10" fill="url(#${p}c)"/>
    <ellipse cx="160" cy="78" rx="18" ry="10" fill="url(#${p}c)"/>
    <ellipse cx="62" cy="50" rx="17" ry="20" fill="url(#${p}w)" stroke="#3a1d52" stroke-width="3"/>
    <ellipse cx="138" cy="50" rx="17" ry="20" fill="url(#${p}w)" stroke="#3a1d52" stroke-width="3"/>
    <circle cx="65" cy="54" r="9" fill="#2a1438"/><circle cx="141" cy="54" r="9" fill="#2a1438"/>
    <circle cx="68" cy="50" r="3.4" fill="#fff"/><circle cx="144" cy="50" r="3.4" fill="#fff"/>
    <path d="M44 22q16-10 32-2" fill="none" stroke="#3a1d52" stroke-width="5" stroke-linecap="round"/>
    <path d="M124 20q16-8 32 2" fill="none" stroke="#3a1d52" stroke-width="5" stroke-linecap="round"/>
    <path d="M78 80q22 22 44 0" fill="none" stroke="#3a1d52" stroke-width="6" stroke-linecap="round"/>
  </g>
  <g class="angry" filter="url(#${p}soft)">
    <ellipse cx="62" cy="54" rx="22" ry="14" fill="#ff3a10" opacity="0.8" filter="url(#${p}glow)"/>
    <ellipse cx="138" cy="54" rx="22" ry="14" fill="#ff3a10" opacity="0.8" filter="url(#${p}glow)"/>
    <path d="M42 46q20 4 38 12q-6 14-20 14t-18-26z" fill="url(#${p}r)" stroke="#2a0a14" stroke-width="3"/>
    <path d="M158 46q-20 4-38 12q6 14 20 14t18-26z" fill="url(#${p}r)" stroke="#2a0a14" stroke-width="3"/>
    <circle cx="64" cy="60" r="4.5" fill="#2a0a14"/><circle cx="136" cy="60" r="4.5" fill="#2a0a14"/>
    <path d="M36 28l46 18" stroke="#2a0a14" stroke-width="8" stroke-linecap="round"/>
    <path d="M164 28l-46 18" stroke="#2a0a14" stroke-width="8" stroke-linecap="round"/>
    <path d="M70 98q30-30 60 0q-30-8-60 0z" fill="url(#${p}m)" stroke="#2a0a14" stroke-width="3" stroke-linejoin="round"/>
    <path d="M84 94q16-9 32 0q-16-3-32 0z" fill="url(#${p}l)"/>
  </g>
</svg>`;
}

// 동백꽃: 빨간 꽃잎 다섯 장, 노란 꽃술, 반들반들한 잎
export function camelliaSvg(p = 'cm') {
  const petal = (a) => `<path transform="rotate(${a} 60 62)" d="M60 62c-14-6-22-22-16-36 4-9 12-12 16-12s12 3 16 12c6 14-2 30-16 36z" fill="url(#${p}p)" stroke="#8a0b20" stroke-width="1.2"/>
    <path transform="rotate(${a} 60 62)" d="M56 24c-4 4-6 10-4 16" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 120 120" class="art-camellia" aria-hidden="true">
  <defs>
    <radialGradient id="${p}p" cx="50%" cy="85%" r="85%"><stop offset="0" stop-color="#9e0f28"/><stop offset="0.45" stop-color="#e2233f"/><stop offset="1" stop-color="#ff6f83"/></radialGradient>
    <linearGradient id="${p}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fc35a"/><stop offset="1" stop-color="#1e6b2c"/></linearGradient>
    <radialGradient id="${p}s" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fff6a8"/><stop offset="1" stop-color="#f0a800"/></radialGradient>
  </defs>
  <path d="M60 70c18 4 40 18 50 40-22 2-42-10-50-40z" fill="url(#${p}l)"/>
  <path d="M68 78c12 8 24 16 34 28" stroke="#c8f0b0" stroke-opacity="0.6" stroke-width="2" fill="none"/>
  <path d="M58 72c-18 2-40 14-50 36 22 4 42-8 50-36z" fill="url(#${p}l)"/>
  ${[0, 72, 144, 216, 288].map(petal).join('')}
  <circle cx="60" cy="62" r="13" fill="url(#${p}s)"/>
  ${[0, 40, 80, 120, 160, 200, 240, 280, 320].map((a) => `<circle cx="${60 + Math.cos((a * Math.PI) / 180) * 9}" cy="${62 + Math.sin((a * Math.PI) / 180) * 9}" r="2.6" fill="#ffe14a" stroke="#c88400" stroke-width="0.8"/>`).join('')}
  <circle cx="56" cy="58" r="3" fill="#fff" opacity="0.8"/>
</svg>`;
}

// 해녀의 테왁: 주황 공(물에 뜨는 박) + 그물 + 줄
export function tewakSvg(p = 'tw') {
  return `<svg viewBox="0 0 120 120" class="art-tewak" aria-hidden="true">
  <defs>
    <radialGradient id="${p}b" cx="38%" cy="32%" r="72%"><stop offset="0" stop-color="#ffd27a"/><stop offset="0.45" stop-color="#ff8c1a"/><stop offset="1" stop-color="#c24a00"/></radialGradient>
    <linearGradient id="${p}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a1e"/><stop offset="1" stop-color="#1c120c"/></linearGradient>
    <clipPath id="${p}c"><circle cx="60" cy="56" r="40"/></clipPath>
  </defs>
  <path d="M38 88q22 34 44 0" fill="#1f6d7a" opacity="0.85"/>
  <path d="M40 90q20 26 40 0" fill="none" stroke="#123c44" stroke-width="2" stroke-dasharray="4 3"/>
  <circle cx="60" cy="56" r="40" fill="url(#${p}b)"/>
  <g clip-path="url(#${p}c)" fill="none" stroke="url(#${p}n)" stroke-width="2.4" opacity="0.85">
    <path d="M20 40q40 14 80 0M18 56q42 16 84 0M20 72q40 14 80 0"/>
    <path d="M40 14q-14 42 0 84M60 14q-8 42 0 84M80 14q-2 42 0 84M100 20q8 36-4 76"/>
  </g>
  <circle cx="60" cy="56" r="40" fill="none" stroke="#7a2e00" stroke-width="1.5"/>
  <path d="M52 18q8-12 16 0" fill="none" stroke="#3a2a1e" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="44" cy="36" rx="12" ry="7" fill="#fff" opacity="0.65" transform="rotate(-30 44 36)"/>
  <circle cx="58" cy="28" r="3" fill="#fff" opacity="0.8"/>
</svg>`;
}

// 친구 귤봇(앞모습): 하얀 동그란 머리, 까만 화면 얼굴에 겁먹은 눈, 새싹, 주황 귤 배·신발
export function friendSvg(p = 'fr', tint = '#ff8c1a') {
  return `<svg viewBox="0 0 100 150" class="art-friend" aria-hidden="true">
  <defs>
    <radialGradient id="${p}h" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.7" stop-color="#e9ecf2"/><stop offset="1" stop-color="#b9c0cc"/></radialGradient>
    <linearGradient id="${p}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3550"/><stop offset="1" stop-color="#0c1120"/></linearGradient>
    <radialGradient id="${p}o" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#ffd08a"/><stop offset="0.5" stop-color="${tint}"/><stop offset="1" stop-color="#b84800"/></radialGradient>
    <linearGradient id="${p}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8be06a"/><stop offset="1" stop-color="#2b8a2e"/></linearGradient>
    <filter id="${p}e" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>
  </defs>
  <ellipse cx="50" cy="146" rx="26" ry="4" fill="#000" opacity="0.18"/>
  <g class="fr-legs">
    <rect x="34" y="112" width="11" height="22" rx="5" fill="url(#${p}h)"/>
    <rect x="55" y="112" width="11" height="22" rx="5" fill="url(#${p}h)"/>
    <ellipse cx="38" cy="137" rx="10" ry="6" fill="url(#${p}o)"/>
    <ellipse cx="62" cy="137" rx="10" ry="6" fill="url(#${p}o)"/>
  </g>
  <path d="M26 96q-14-14-12-30" stroke="#dfe3ea" stroke-width="10" stroke-linecap="round" fill="none"/>
  <path d="M74 96q14-14 12-30" stroke="#dfe3ea" stroke-width="10" stroke-linecap="round" fill="none"/>
  <circle cx="14" cy="64" r="6" fill="url(#${p}h)"/><circle cx="86" cy="64" r="6" fill="url(#${p}h)"/>
  <rect x="27" y="84" width="46" height="34" rx="16" fill="url(#${p}h)"/>
  <circle cx="50" cy="100" r="11" fill="url(#${p}o)"/>
  <ellipse cx="46" cy="96" rx="4" ry="2.5" fill="#fff" opacity="0.7"/>
  <ellipse cx="50" cy="50" rx="36" ry="34" fill="url(#${p}h)"/>
  <rect x="24" y="36" width="52" height="32" rx="15" fill="url(#${p}v)"/>
  <g class="fr-eyes" filter="url(#${p}e)" stroke="#5ff2ff" stroke-width="4" stroke-linecap="round" fill="none">
    <path d="M34 46l8 5-8 5"/><path d="M66 46l-8 5 8 5"/>
  </g>
  <g stroke="#bffaff" stroke-width="2" stroke-linecap="round" fill="none">
    <path d="M34 46l8 5-8 5"/><path d="M66 46l-8 5 8 5"/>
    <path d="M44 62q6-4 12 0"/>
  </g>
  <ellipse cx="34" cy="26" rx="10" ry="5" fill="#fff" opacity="0.8" transform="rotate(-25 34 26)"/>
  <rect x="47" y="8" width="6" height="12" rx="3" fill="url(#${p}g)"/>
  <path d="M52 12c6-12 22-14 30-8-8 10-22 12-30 8z" fill="url(#${p}g)"/>
  <path d="M84 30q6 6 2 12-6-2-2-12z" fill="#7fd7ff" opacity="0.9" class="fr-sweat"/>
</svg>`;
}

// 번개 한 줄기(폴리라인 점들) — 흰 심 + 보라 빛
export function boltSvg(points, cls = 'art-bolt') {
  const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  return `<svg class="${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <path d="${d}" stroke="#c890ff" stroke-width="5" fill="none" opacity="0.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
  <path d="${d}" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
</svg>`;
}
