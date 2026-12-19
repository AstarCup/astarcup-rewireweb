// AstarCup PWA service worker.
// 只在生产环境注册（见 src/main.tsx），不会影响 vite dev。
// 策略：HTML 走 network-first（避免部署后拿到旧页面），静态资源走 stale-while-revalidate。
// API / 文件 / 回放资源不拦截，避免影响登录态与动态内容。

const CACHE = "astarcup-shell-v1";
const PRECACHE = ["/", "/index.html", "/manifest.webmanifest", "/icons/icon-192.png"];

/** 这些路径含动态内容或大文件，交给浏览器自己处理 */
function shouldSkip(url) {
  return (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/files/") ||
    url.pathname === "/retro" ||
    url.pathname.startsWith("/retro/") ||
    url.pathname.startsWith("/replayviewer/") ||
    url.pathname.startsWith("/vendor/")
  );
}

async function putCache(request, response) {
  if (!response || !response.ok) return;
  // clone 必须在 await 之前，否则响应体可能已被页面读取
  const copy = response.clone();
  const cache = await caches.open(CACHE);
  await cache.put(request, copy);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            // 同时清理早期 astracup-* 拼写产生的缓存
            (key) =>
              (key.startsWith("astarcup-") || key.startsWith("astracup-")) && key !== CACHE,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || shouldSkip(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          await putCache("/index.html", response);
          return response;
        } catch {
          return (await caches.match("/index.html")) || Response.error();
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      const network = fetch(request)
        .then((response) => {
          void putCache(request, response);
          return response;
        })
        .catch(() => null);

      if (cached) {
        // 后台更新，不阻塞页面渲染
        void network;
        return cached;
      }
      const response = await network;
      return response || Response.error();
    })(),
  );
});
