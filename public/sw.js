/* 同航 OAR service worker：只負責通知：推播、計時中的常駐「前進中」通知（不做離線快取） */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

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
