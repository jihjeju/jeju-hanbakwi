// 제주오름 서비스 워커 (components/ServiceWorker.tsx 가 배포 화면에서만 등록).
// 하는 일은 두 가지뿐입니다.
//  1) 화면 이동이 인터넷 끊김으로 실패하면 미리 받아 둔 "/offline" 화면(인터넷이 연결되지 않았어요)을 보여 줍니다.
//  2) 이름에 해시가 붙어 내용이 바뀌지 않는 정적 파일(/_next/static, 아이콘)은 한 번 받으면 저장해 두고 다시 씁니다.
// 코스 목록 같은 데이터(API 서버 · 화면 HTML · 서버 액션)는 저장하지 않습니다. 오래된 코스·날씨를 보여 주지 않으려고요.
// 이 파일을 고치면 CACHE 의 숫자를 올려 주세요. 새 서비스 워커가 옛 저장소를 지웁니다.
const CACHE = "jeju-oreum-v1";
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const res = await fetch(OFFLINE_URL, { cache: "reload" });
      await cache.put(OFFLINE_URL, res.clone());
      // 오프라인 화면이 쓰는 CSS 도 함께 받아 둠 (처음 연 화면의 CSS 는 서비스 워커가 생기기 전에 받아서 저장돼 있지 않음)
      const css = (await res.text()).match(/\/_next\/static\/[^"'\s]+\.css/g) ?? [];
      await cache.addAll([...new Set(css)]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

function isStaticFile(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // API 서버 · 지도 타일 · 글꼴 같은 다른 주소는 손대지 않음 (브라우저가 평소처럼 받음)
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    // 화면 이동: 늘 인터넷에서 새로 받고, 실패할 때만 오프라인 화면
    event.respondWith(fetch(req).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()));
    return;
  }

  if (isStaticFile(url)) {
    event.respondWith(
      (async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(req, res.clone());
        }
        return res;
      })(),
    );
  }
});
