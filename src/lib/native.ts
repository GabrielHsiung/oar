/**
 * 原生 App（Capacitor Android／iOS 殼）偵測與小工具。
 *
 * App 是「遠端網址殼」：WebView 直接載入 Vercel 上的網站，所以同一份網頁程式碼
 * 同時跑在瀏覽器與 App 裡。需要分流時（例如 App 內隱藏 Google 登入、改用驗證碼），
 * 用這裡的函式判斷，不要自己讀 window.Capacitor。
 *
 * 全部都安全地在 SSR 回傳 false／no-op；@capacitor/* 外掛只在原生環境動態載入。
 */

import nativeConfig from "../../native.config.json";

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  isPluginAvailable?: (name: string) => boolean;
};

function cap(): CapacitorGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
}

/** 是否在原生 App（Android／iOS）裡面執行 */
export function isNativeApp(): boolean {
  return Boolean(cap()?.isNativePlatform?.());
}

/** "android" | "ios" | "web" */
export function nativePlatform(): "android" | "ios" | "web" {
  const p = cap()?.getPlatform?.();
  return p === "android" || p === "ios" ? p : "web";
}

/** 輕觸震動（App 內用原生 Haptics；網頁用 navigator.vibrate，不支援就略過） */
export async function hapticTap(style: "light" | "medium" | "heavy" = "light"): Promise<void> {
  try {
    if (isNativeApp()) {
      const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
      const map = { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy } as const;
      await Haptics.impact({ style: map[style] });
      return;
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(style === "heavy" ? 20 : 10);
  } catch {
    // 震動失敗不影響功能
  }
}

/**
 * Android 實體返回鍵：網頁有上一頁就返回，否則把 App 縮到背景（不是直接關閉）。
 * Capacitor 預設已會返回上一頁；需要自訂時在 client 端呼叫一次，回傳取消監聽的函式。
 */
export async function listenBackButton(onRoot?: () => void): Promise<() => void> {
  if (nativePlatform() !== "android") return () => {};
  const { App } = await import("@capacitor/app");
  const handle = await App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else if (onRoot) onRoot();
    else void App.minimizeApp();
  });
  return () => void handle.remove();
}

/* ───────────────────────── 原生 Google（OAuth）登入 ───────────────────────── */

/**
 * OAuth 完成後回到 App 的網址（自訂 URL scheme = appId）。
 * Android 的 intent-filter（AndroidManifest.xml）與 iOS 的 CFBundleURLTypes（Info.plist）
 * 都用 appId 當 scheme；Supabase → Authentication → URL Configuration 也要加入這個網址。
 */
export const NATIVE_AUTH_CALLBACK = `${nativeConfig.appId}://auth/callback`;

/**
 * App 內能不能走「系統瀏覽器 OAuth」：要在原生 App 裡，而且安裝的 App 版本已內建
 * Browser 與 App 外掛（舊版 App 載入新網站時會回傳 false，就繼續隱藏 Google 按鈕）。
 */
export function nativeOAuthAvailable(): boolean {
  const c = cap();
  if (!c?.isNativePlatform?.()) return false;
  const has = c.isPluginAvailable;
  return typeof has === "function" && has("Browser") && has("App");
}

/** 用系統瀏覽器開網址（Android：Chrome Custom Tab；iOS：SFSafariViewController） */
export async function openSystemBrowser(url: string): Promise<void> {
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url });
}

/** 關掉 openSystemBrowser 開的瀏覽器（已經關了也不會出錯） */
export async function closeSystemBrowser(): Promise<void> {
  try {
    const { Browser } = await import("@capacitor/browser");
    await Browser.close();
  } catch {
    // 已經關閉／平台不支援
  }
}

/** 使用者自己關掉系統瀏覽器（取消登入）時通知；回傳取消監聽的函式 */
export async function onSystemBrowserClosed(cb: () => void): Promise<() => void> {
  if (!isNativeApp()) return () => {};
  const { Browser } = await import("@capacitor/browser");
  const handle = await Browser.addListener("browserFinished", cb);
  return () => void handle.remove();
}

/**
 * 監聽「回到 App」的登入網址（app.paipai.social://auth/callback?...）。
 * - App 在背景：appUrlOpen 事件（Capacitor 會保留到有人監聽為止，晚一點註冊也收得到）
 * - App 被系統關掉後重新開啟：再用 getLaunchUrl() 補查一次
 * 同一個網址只回呼一次。回傳取消監聽的函式。
 */
export async function listenNativeAuthCallback(cb: (url: URL) => void): Promise<() => void> {
  if (!nativeOAuthAvailable()) return () => {};
  const { App } = await import("@capacitor/app");
  // getLaunchUrl() 在整個 App 執行期間都會回傳同一個網址，用 localStorage 記住處理過的，避免重複兌換
  const KEY = "paipai:handled-auth-callback";
  const handle = (raw: string | undefined) => {
    if (!raw || !raw.startsWith(NATIVE_AUTH_CALLBACK)) return;
    try {
      if (localStorage.getItem(KEY) === raw) return;
      localStorage.setItem(KEY, raw);
    } catch {
      // 無法存取 localStorage 時照常處理
    }
    try {
      cb(new URL(raw));
    } catch {
      // 網址格式不對就忽略
    }
  };
  const listener = await App.addListener("appUrlOpen", ({ url }) => handle(url));
  try {
    handle((await App.getLaunchUrl())?.url);
  } catch {
    // 沒有啟動網址
  }
  return () => void listener.remove();
}
