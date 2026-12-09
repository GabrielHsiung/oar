/*
 * 拍拍 service worker：
 * 1. 通知：推播、計時中的常駐「前進中」通知。
 * 2. 沒網路也打得開（離線優先）：
 *    - /_next/static/*、圖示：先用快取（檔名有 hash，不會過期）。
 *    - 頁面（導覽）：先走網路，成功就存一份；連不上時用上次存的那一頁（沒有就用 /snap）。
 *    - API（Supabase）不經過這裡，資料的離線由 App 自己的待送佇列處理（src/lib/store/outbox.ts）。
 */
const STATIC_CACHE = "paipai-static-v1";
const PAGE_CACHE = "paipai-pages-v1";
const KEEP = [STATIC_CACHE, PAGE_CACHE];
const MAX_PAGES = 40;
const MAX_STATIC = 300;
/** 這些頁面才存（需要登入的 App 頁；登入頁、callback 不存） */
const APP_PAGES = /^\/(snap|rooms|me|explore|welcome|r\/)/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith("paipai-") && !KEEP.includes(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.type === "basic") {
          event.waitUntil(cache.put(req, res.clone()).then(() => trim(STATIC_CACHE, MAX_STATIC)));
        }
        return res;
      }),
    );
    return;
  }

  if (req.mode === "navigate") {
    const key = url.origin + url.pathname;
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          // 被導去登入頁（redirected）的不要存
          if (res.ok && !res.redirected && res.type === "basic" && APP_PAGES.test(url.pathname)) {
            const copy = res.clone();
            event.waitUntil(caches.open(PAGE_CACHE).then((c) => c.put(key, copy)).then(() => trim(PAGE_CACHE, MAX_PAGES)));
          }
          return res;
        } catch (err) {
          const cache = await caches.open(PAGE_CACHE);
          const hit = (await cache.match(key)) || (await cache.match(url.origin + "/snap")) || (await cache.match(url.origin + "/rooms"));
          if (hit) return hit;
          throw err;
        }
      })(),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "同航 OAR";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || undefined,
      data: { url: data.url || "/rooms" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/rooms", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (wins) => {
      // 已經開在那一頁：直接切過去
      const same = wins.find((w) => w.url === url && "focus" in w);
      if (same) return same.focus();
      for (const w of wins) {
        if ("focus" in w) {
          try {
            if ("navigate" in w) await w.navigate(url);
          } catch {
            /* 沒被這個 SW 控制的分頁不能 navigate，至少切過去 */
          }
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
