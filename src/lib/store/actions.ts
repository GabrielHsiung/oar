/**
 * 寫入動作的本地邏輯已搬到共用套件 packages/core/src/store/actions.ts（網頁與 App 共用）。
 * 這裡只留網頁專屬的部分：版本（環境變數）、平台（Capacitor 殼）、示範模式的 localStorage，
 * 並把它們注入 core（configurePlatform），其餘原樣轉出口。
 */
import { configurePlatform } from "@paipai/core/platform";

/** 意見回饋附帶的版本與平台（不收集其他裝置資訊） */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0";

export function appPlatform(): string {
  if (typeof window === "undefined") return "web";
  const cap = (window as unknown as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  const p = cap?.getPlatform?.();
  return p && p !== "web" ? p : "web";
}

configurePlatform({
  appVersion: APP_VERSION,
  platform: appPlatform,
  // 伺服器端沒有 localStorage：呼叫時丟錯，core 會接住（和搬家前一樣）
  storage: {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
  },
});

export * from "@paipai/core/store/actions";
