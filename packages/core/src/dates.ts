import type { DateKey } from "./types";
import { coreLocale, coreMessages, fill, plural, type CoreLocale } from "./i18n";

/** 依使用者本地時區的日期字串 YYYY-MM-DD */
export function toDateKey(d: Date): DateKey {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* ───────── 時區（v14）：使用者可以在設定裡指定；沒指定＝跟著裝置 ───────── */

let userTimeZone: string | null = null;
let zonedFormat: { tz: string; fmt: Intl.DateTimeFormat } | null = null;

/** 裝置的時區（IANA） */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Taipei";
  } catch {
    return "Asia/Taipei";
  }
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** 由資料層在讀到自己的個人資料時呼叫（null＝自動） */
export function setUserTimeZone(tz: string | null | undefined) {
  userTimeZone = tz && isValidTimeZone(tz) ? tz : null;
}

/** 現在用的時區：設定的 → 裝置的 */
export function effectiveTimeZone(): string {
  return userTimeZone ?? deviceTimeZone();
}

/** 某個時間點在指定時區是哪一天 */
export function zonedDateKey(d: Date, tz: string): DateKey {
  if (zonedFormat?.tz !== tz) {
    zonedFormat = { tz, fmt: new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }) };
  }
  const parts = zonedFormat.fmt.formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** 「今天」：有設定時區就用那個時區的日期，沒有就跟原本一樣用裝置時間 */
export function todayKey(now: Date = new Date()): DateKey {
  if (userTimeZone && userTimeZone !== deviceTimeZone()) return zonedDateKey(now, userTimeZone);
  return toDateKey(now);
}

/** 把 YYYY-MM-DD 解析成本地午夜的 Date */
export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** b - a 的天數（整數） */
export function diffDays(a: DateKey, b: DateKey): number {
  const ms = fromDateKey(b).getTime() - fromDateKey(a).getTime();
  return Math.round(ms / 86_400_000);
}

/** 旅程總天數（含首尾）。不設期限（end = null）時＝到今天為止的天數 */
export function journeyLength(start: DateKey, end: DateKey | null, today: DateKey = todayKey()): number {
  if (end === null) return Math.max(1, diffDays(start, today) + 1);
  return diffDays(start, end) + 1;
}

/** 今天是旅程第幾天（1 起算；有期限時夾在 1..總天數） */
export function journeyDay(start: DateKey, end: DateKey | null, today: DateKey = todayKey()): number {
  const n = Math.max(diffDays(start, today) + 1, 1);
  return end === null ? n : Math.min(n, journeyLength(start, end));
}

/** 倒數：距離結束日還有幾天（含今天）；不設期限回傳 null；已過期回傳 0 */
export function daysLeft(end: DateKey | null, today: DateKey = todayKey()): number | null {
  if (end === null) return null;
  return Math.max(0, diffDays(today, end) + 1);
}

/** 還沒開始的旅程：距離開始還有幾天；已開始回傳 0 */
export function daysUntilStart(start: DateKey, today: DateKey = todayKey()): number {
  return Math.max(0, diffDays(today, start));
}

/** 從 start 到 end（含）的每一天 */
export function eachDay(start: DateKey, end: DateKey): DateKey[] {
  const out: DateKey[] = [];
  const total = diffDays(start, end);
  for (let i = 0; i <= total; i++) out.push(addDays(start, i));
  return out;
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 「12 月 1 日（二）」／"Tue, Dec 1" */
export function formatDateLong(key: DateKey, locale: CoreLocale = coreLocale()): string {
  const d = fromDateKey(key);
  const t = coreMessages(locale).dates;
  return fill(t.long, { m: d.getMonth() + 1, mon: MONTHS_EN[d.getMonth()], d: d.getDate(), w: t.weekdays[d.getDay()] });
}

/** 「12/1」 */
export function formatDateShort(key: DateKey, locale: CoreLocale = coreLocale()): string {
  const d = fromDateKey(key);
  return fill(coreMessages(locale).dates.short, { m: d.getMonth() + 1, d: d.getDate() });
}

/** 「2026/12/01」 */
export function formatDateFull(key: DateKey): string {
  return key.replaceAll("-", "/");
}

/** 「下午 3:05」／"3:05 PM" */
export function formatClock(iso: string, locale: CoreLocale = coreLocale()): string {
  const d = new Date(iso);
  const h = d.getHours();
  const t = coreMessages(locale).dates;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return fill(t.clock, { period: h < 12 ? t.am : t.pm, h: h12, mm: String(d.getMinutes()).padStart(2, "0") });
}

/** 「剛剛」「12 分鐘前」「3 小時前」「昨天」「3 天前」 */
export function formatRelative(iso: string, now: Date = new Date(), locale: CoreLocale = coreLocale()): string {
  const t = coreMessages(locale).dates;
  const diff = Math.max(0, now.getTime() - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return t.justNow;
  if (min < 60) return plural(t.minutesAgo, min, locale);
  const hr = Math.floor(min / 60);
  if (hr < 24) return plural(t.hoursAgo, hr, locale);
  const days = diffDays(toDateKey(new Date(iso)), toDateKey(now));
  if (days <= 1) return t.yesterday;
  return plural(t.daysAgo, days, locale);
}
