// 화면 없이 테스트할 수 있는 순수 충돌·기하 함수들.
// 좌표계: x·z 가 바닥, y 가 위쪽.

export function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// 프레임 속도와 상관없이 같은 느낌으로 따라가게 하는 감쇠 보간.
export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

// -PI ~ PI 범위의 각도 차이.
export function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function dampAngle(current, target, lambda, dt) {
  return current + angleDiff(target, current) * (1 - Math.exp(-lambda * dt));
}

// 퍼져 나가는 충격파 고리. 고리 위를 점프로 넘으면 맞지 않습니다.
export function ringHit(ring, p, playerRadius = 0.4) {
  const d = dist2D(ring.cx, ring.cz, p.x, p.z);
  return Math.abs(d - ring.r) < ring.width / 2 + playerRadius && p.y < ring.height;
}

// 중심에서 뻗은 막대(촉수, 용암 줄기)가 회전하며 쓸고 지나가는 공격.
export function sweepHit(bar, p, playerRadius = 0.4) {
  const dx = p.x - bar.cx;
  const dz = p.z - bar.cz;
  const ux = Math.cos(bar.angle);
  const uz = Math.sin(bar.angle);
  const along = dx * ux + dz * uz;
  const perp = Math.abs(dx * uz - dz * ux);
  return (
    along >= bar.rInner - playerRadius &&
    along <= bar.rOuter + playerRadius &&
    perp < bar.thickness / 2 + playerRadius &&
    p.y < bar.height
  );
}

// 바닥의 원형 범위(폭발, 용암 웅덩이).
export function circleHit(cx, cz, radius, p, playerRadius = 0.4, maxY = 1.2) {
  return dist2D(cx, cz, p.x, p.z) < radius + playerRadius && p.y < maxY;
}

export function sphereHit(a, ar, b, br) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  const r = ar + br;
  return dx * dx + dy * dy + dz * dz < r * r;
}

// 원기둥(보스 몸통) 밖으로 밀어내기. 겹쳤으면 새 x·z 를, 아니면 null.
export function pushOutOfCylinder(p, cx, cz, radius, playerRadius = 0.4) {
  const dx = p.x - cx;
  const dz = p.z - cz;
  const d = Math.hypot(dx, dz);
  const min = radius + playerRadius;
  if (d >= min) return null;
  if (d < 1e-5) return { x: cx + min, z: cz };
  return { x: cx + (dx / d) * min, z: cz + (dz / d) * min };
}

// 원형 무대 안에 가두기(돌담이 있는 라운드).
export function clampToCircle(x, z, radius) {
  const d = Math.hypot(x, z);
  if (d <= radius) return { x, z };
  return { x: (x / d) * radius, z: (z / d) * radius };
}

// 펀치: 플레이어 앞쪽 부채꼴 안에 목표가 있는지.
export function inPunchRange(p, facing, target, range, targetRadius = 0, arc = Math.PI * 0.6) {
  const dx = target.x - p.x;
  const dz = target.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d > range + targetRadius) return false;
  if (Math.abs(target.y - (p.y + 0.6)) > 1.6 + targetRadius) return false;
  if (d < targetRadius + 0.3) return true;
  const ang = Math.atan2(dz, dx);
  return Math.abs(angleDiff(ang, facing)) < arc / 2;
}
