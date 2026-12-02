"use client";

/**
 * 計時進行中的常駐通知（網頁版的 widget 替代方案）。
 * 只在已允許通知、而且 service worker 已註冊（開過推播）時顯示；不會主動要權限。
 * 同一個 tag 會覆蓋，所以每分鐘更新一次不會跳出一堆通知。
 */
export const ONGOING_TAG = "oar-ongoing";

export interface OngoingInfo {
  taskTitle: string;
  minutes: number;
  paused: boolean;
  roomId: string;
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined") return null;
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return null;
  if (Notification.permission !== "granted") return null;
  try {
    return (await navigator.serviceWorker.getRegistration("/")) ?? null;
  } catch {
    return null;
  }
}

export async function ongoingAvailable(): Promise<boolean> {
  return Boolean(await registration());
}

export async function showOngoing(info: OngoingInfo): Promise<void> {
  const reg = await registration();
  if (!reg) return;
  const m = Math.max(0, Math.floor(info.minutes));
  const body = `「${info.taskTitle}」${info.paused ? "暫停中，" : ""}已前進 ${m} 分鐘`;
  try {
    await reg.showNotification(info.paused ? "暫停中 ⏸" : "前進中 ⛵", {
      tag: ONGOING_TAG,
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      requireInteraction: true,
      silent: true,
      data: { url: `/r/${info.roomId}/tasks` },
      // renotify 不在 TS 的 NotificationOptions 型別裡，但瀏覽器支援
      ...({ renotify: false } as object),
    });
  } catch {
    /* 有些瀏覽器不允許，就算了 */
  }
}

export async function closeOngoing(): Promise<void> {
  const reg = await registration();
  if (!reg) return;
  try {
    const list = await reg.getNotifications({ tag: ONGOING_TAG });
    list.forEach((n) => n.close());
  } catch {
    /* ignore */
  }
}
