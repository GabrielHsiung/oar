"use client";

/**
 * 手機／電腦推播（Web Push）
 * - Android Chrome、電腦 Chrome/Edge/Firefox：直接可用
 * - iPhone／iPad：iOS 16.4 以上，且要先「加入主畫面」並從主畫面打開
 * 伺服器端：通知寫入 notifications 表 → trigger 呼叫 Edge Function send-push → 送到這裡註冊的訂閱
 */
import { getSupabaseBrowserClient } from "./supabase/client";
import { isSupabaseConfigured } from "./supabase/config";

export type PushSupport = "ok" | "demo" | "unsupported" | "ios-needs-home-screen" | "denied";

export function pushSupport(): PushSupport {
  if (!isSupabaseConfigured) return "demo";
  if (typeof window === "undefined") return "unsupported";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  if (ios && !standalone) return "ios-needs-home-screen";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}

const b64ToBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** 這台裝置是否已經開啟推播 */
export async function isPushEnabled(): Promise<boolean> {
  if (pushSupport() !== "ok") return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return Boolean(await reg?.pushManager.getSubscription());
}

/** 開啟推播：要求權限 → 註冊 service worker → 訂閱 → 存到資料庫 */
export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  const support = pushSupport();
  if (support === "demo") return { ok: false, error: "示範模式沒有推播。" };
  if (support === "ios-needs-home-screen") return { ok: false, error: "iPhone 要先在 Safari 按「分享 → 加入主畫面」，再從主畫面打開。" };
  if (support === "unsupported") return { ok: false, error: "這個瀏覽器不支援推播通知。" };
  if (support === "denied") return { ok: false, error: "通知權限被關掉了，請到瀏覽器設定打開。" };
  const client = getSupabaseBrowserClient();
  if (!client) return { ok: false, error: "尚未連線。" };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, error: "沒有允許通知。" };
  const { data: key, error: keyError } = await client.rpc("vapid_public_key");
  if (keyError || !key) return { ok: false, error: "推播服務還沒設定好。" };
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(String(key)) }));
  const json = sub.toJSON();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { ok: false, error: "請先登入。" };
  const { error } = await client.from("push_subscriptions").upsert(
    { user_id: auth.user.id, endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
    { onConflict: "endpoint" },
  );
  if (error) return { ok: false, error: "儲存訂閱失敗，請再試一次。" };
  return { ok: true };
}

/** 關閉這台裝置的推播 */
export async function disablePush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  const client = getSupabaseBrowserClient();
  await client?.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}
