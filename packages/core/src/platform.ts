/**
 * 平台注入點：core 不碰 window／localStorage／process.env，
 * 由網頁（src/lib/store/actions.ts）或 App（mobile/src/lib/core-platform.ts）在啟動時設定。
 *
 * 沒設定時的預設值＝「網頁、版本 0.1.0、沒有本機儲存」，所以任何地方忘了設定也不會壞。
 */

/** 同步的小型 key-value 儲存（網頁＝localStorage；App 之後可接 MMKV） */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface CorePlatform {
  /** App／網站版本（意見回饋附帶） */
  appVersion: string;
  /** "web" | "android" | "ios" */
  platform: () => string;
  /** 示範模式用的本機儲存；沒有就不存 */
  storage: KeyValueStorage | null;
}

let current: CorePlatform = {
  appVersion: "0.1.0",
  platform: () => "web",
  storage: null,
};

export function configurePlatform(p: Partial<CorePlatform>): void {
  current = { ...current, ...p };
}

export function getPlatform(): CorePlatform {
  return current;
}
