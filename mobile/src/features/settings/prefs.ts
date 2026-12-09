/**
 * 設定頁的小工具：只存在這台裝置的偏好（語言、觸感）、時區顯示、被敲間隔、提醒時間的文字。
 * 和網頁 src/components/settings/prefs.ts 同一套選項與文案。
 */
import { useCallback, useSyncExternalStore } from "react";
import { useMMKVString } from "react-native-mmkv";
import { deviceTimeZone } from "@paipai/core/dates";
import { hapticsEnabled, setHapticsEnabled } from "@/lib/haptics";
import { storage } from "@/lib/storage";

/* ───────── 語言 ───────── */

/**
 * 拍拍目前只有繁體中文（台灣）：選項只有「繁體中文」與「跟隨系統」——不放還沒翻譯的語言；
 * 「跟隨系統」先記住，等之後有其他語言時就會自動跟著手機切換。
 */
export type LanguagePref = "zh-TW" | "system";
export const LANG_KEY = "oar:lang";
export const LANGUAGE_LABEL: Record<LanguagePref, string> = { "zh-TW": "繁體中文", system: "跟隨系統" };

export function useLanguagePref(): [LanguagePref, (v: LanguagePref) => void] {
  const [raw, setRaw] = useMMKVString(LANG_KEY, storage);
  const value: LanguagePref = raw === "system" ? "system" : "zh-TW";
  return [value, useCallback((v: LanguagePref) => setRaw(v), [setRaw])];
}

/* ───────── 觸感回饋 ───────── */

const hapticListeners = new Set<() => void>();
export function useHapticsPref(): [boolean, (v: boolean) => void] {
  const on = useSyncExternalStore(
    (l) => {
      hapticListeners.add(l);
      return () => hapticListeners.delete(l);
    },
    hapticsEnabled,
  );
  const set = useCallback((v: boolean) => {
    setHapticsEnabled(v);
    hapticListeners.forEach((l) => l());
  }, []);
  return [on, set];
}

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

/** 某個時區現在幾點（「下午 3:05」）；Hermes 的 Intl 不支援時區時回傳空字串 */
export function clockIn(tz: string, now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: false }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === "hour")?.value ?? NaN) % 24;
    const m = parts.find((p) => p.type === "minute")?.value ?? "";
    if (!Number.isFinite(h) || !m) return "";
    return `${h < 12 ? "上午" : "下午"} ${h % 12 === 0 ? 12 : h % 12}:${m}`;
  } catch {
    return "";
  }
}

/** 設定列上的值：「自動（台北）」或「東京」 */
export function timezoneSummary(tz: string | null | undefined): string {
  return tz ? zoneCity(tz) : `自動（${zoneCity(deviceTimeZone())}）`;
}

/* ───────── 被敲一下 ───────── */

export const NUDGE_GAPS: { value: number; label: string; short: string; hint?: string }[] = [
  { value: 0, label: "誰都可以隨時敲我", short: "隨時" },
  { value: 60, label: "同一個人 1 分鐘一次", short: "1 分鐘一次" },
  { value: 600, label: "同一個人 10 分鐘一次", short: "10 分鐘一次" },
  { value: 3600, label: "同一個人 1 小時一次", short: "1 小時一次" },
  { value: -1, label: "不接受敲", short: "不接受", hint: "朋友會看到「目前不接受敲一下」" },
];

export function nudgeSummary(gap: number | undefined): string {
  return NUDGE_GAPS.find((g) => g.value === (gap ?? 0))?.short ?? "自訂";
}

/* ───────── 每日提醒時間 ───────── */

export const DEFAULT_REMINDER = "21:00";

/** "21:00" → 「晚上 9:00」 */
export function clockLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const period = h < 5 ? "凌晨" : h < 12 ? "上午" : h < 18 ? "下午" : "晚上";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${h12}:${String(m).padStart(2, "0")}`;
}

export function toHHMM(minutes: number): string {
  const t = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function fromHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (Number.isFinite(h) ? h : 21) * 60 + (Number.isFinite(m) ? m : 0);
}
