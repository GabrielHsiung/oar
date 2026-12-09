"use client";

/**
 * 只存在這台裝置的偏好（語言），以及時區的顯示名稱。
 *
 * 語言：拍拍目前只有繁體中文（台灣）。選項只有「繁體中文」與「跟隨系統」——
 * 不放還沒翻譯的語言；「跟隨系統」先記住，等之後有其他語言時就會自動跟著手機切換。
 */
import { useSyncExternalStore } from "react";
import { deviceTimeZone } from "@/lib/dates";

export type LanguagePref = "zh-TW" | "system";
const LANG_KEY = "oar:lang";
const listeners = new Set<() => void>();

export function readLanguagePref(): LanguagePref {
  try {
    return localStorage.getItem(LANG_KEY) === "system" ? "system" : "zh-TW";
  } catch {
    return "zh-TW";
  }
}

export function writeLanguagePref(v: LanguagePref) {
  try {
    localStorage.setItem(LANG_KEY, v);
  } catch {
    /* 無痕模式存不了就算了 */
  }
  listeners.forEach((l) => l());
}

export function useLanguagePref(): LanguagePref {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readLanguagePref,
    () => "zh-TW",
  );
}

export const LANGUAGE_LABEL: Record<LanguagePref, string> = { "zh-TW": "繁體中文", system: "跟隨系統" };

/* ───────── 時區 ───────── */

/** 常用時區（台灣使用者最常去、最常有朋友在的地方）；其他的照樣支援「自動」 */
export const TIMEZONES: { tz: string; city: string; region: string }[] = [
  { tz: "Asia/Taipei", city: "台北", region: "台灣" },
  { tz: "Asia/Hong_Kong", city: "香港", region: "香港" },
  { tz: "Asia/Shanghai", city: "上海", region: "中國" },
  { tz: "Asia/Tokyo", city: "東京", region: "日本" },
  { tz: "Asia/Seoul", city: "首爾", region: "韓國" },
  { tz: "Asia/Singapore", city: "新加坡", region: "新加坡" },
  { tz: "Asia/Bangkok", city: "曼谷", region: "泰國" },
  { tz: "Australia/Sydney", city: "雪梨", region: "澳洲" },
  { tz: "Europe/London", city: "倫敦", region: "英國" },
  { tz: "Europe/Paris", city: "巴黎", region: "法國" },
  { tz: "America/New_York", city: "紐約", region: "美東" },
  { tz: "America/Los_Angeles", city: "洛杉磯", region: "美西" },
  { tz: "America/Vancouver", city: "溫哥華", region: "加拿大" },
];

/** Asia/Taipei → 台北；不在清單裡的顯示最後一段（例如 Africa/Mbabane → Mbabane） */
export function zoneCity(tz: string): string {
  return TIMEZONES.find((z) => z.tz === tz)?.city ?? tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
}

/** 某個時區現在幾點（「下午 3:05」） */
export function clockIn(tz: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("zh-TW", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true }).format(now);
  } catch {
    return "";
  }
}

/** 設定列上的值：「自動（台北）」或「東京」 */
export function timezoneSummary(tz: string | null | undefined): string {
  return tz ? zoneCity(tz) : `自動（${zoneCity(deviceTimeZone())}）`;
}
