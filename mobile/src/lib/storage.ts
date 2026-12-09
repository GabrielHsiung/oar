import { createMMKV } from "react-native-mmkv";

/**
 * 本機同步儲存（MMKV）：快照、草稿、看過的限時動態、上次選的房間／任務。
 * 同步讀取（<1ms），所以冷啟動可以在關掉 Splash 前就把上次的畫面準備好（docs/RN-UX.md §5.11）。
 * 登入狀態（Supabase session）另外放 AsyncStorage（supabase-js 官方支援的介面）。
 */
export const storage = createMMKV({ id: "paipai" });

export function readJSON<T>(key: string): T | null {
  try {
    const raw = storage.getString(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    storage.set(key, JSON.stringify(value));
  } catch {
    /* 存不了不影響使用 */
  }
}

/** 同步的 key-value 介面（給 @paipai/core 的 configurePlatform） */
export const kv = {
  getItem: (k: string) => storage.getString(k) ?? null,
  setItem: (k: string, v: string) => storage.set(k, v),
};
