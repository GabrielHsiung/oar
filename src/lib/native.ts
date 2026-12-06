/**
 * 原生 App（Capacitor Android／iOS 殼）偵測與小工具。
 *
 * App 是「遠端網址殼」：WebView 直接載入 Vercel 上的網站，所以同一份網頁程式碼
 * 同時跑在瀏覽器與 App 裡。需要分流時（例如 App 內隱藏 Google 登入、改用驗證碼），
 * 用這裡的函式判斷，不要自己讀 window.Capacitor。
 *
 * 全部都安全地在 SSR 回傳 false／no-op；@capacitor/* 外掛只在原生環境動態載入。
 */

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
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
