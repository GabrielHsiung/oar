/**
 * 日期／時間的顯示（依現在的語言）。
 *
 * Hermes 有 Intl.DateTimeFormat／NumberFormat（Android、iOS 都有），但沒有 Intl.RelativeTimeFormat，
 * Intl.PluralRules 也不一定有：相對時間（「3 分鐘前」）用 @paipai/core/dates 的 formatRelative（語言表＋單複數），
 * 這裡只包 Intl.DateTimeFormat，失敗（舊版 Hermes、不認得的語言）時退回 core 的格式。
 * 繁體中文一律用 core 的寫法（「下午 3:05」「2027/1/31」），和網頁、原本的 App 完全一樣。
 */
import { formatClock, formatDateFull, toDateKey } from "@paipai/core/dates";
import { getLocale, intlLocale } from "./index";

const cache = new Map<string, Intl.DateTimeFormat | null>();
function dtf(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat | null {
  const key = `${intlLocale()}|${JSON.stringify(options)}`;
  if (!cache.has(key)) {
    try {
      cache.set(key, new Intl.DateTimeFormat(intlLocale(), options));
    } catch {
      cache.set(key, null);
    }
  }
  return cache.get(key) ?? null;
}

const toDate = (v: Date | string | number) => (v instanceof Date ? v : new Date(v));

/** 幾點幾分：「下午 3:05」／"3:05 PM" */
export function formatTimeOfDay(v: Date | string | number): string {
  const d = toDate(v);
  if (getLocale() !== "zh-Hant") {
    const f = dtf({ hour: "numeric", minute: "2-digit" });
    if (f) {
      try {
        return f.format(d);
      } catch {
        /* 退回 core */
      }
    }
  }
  return formatClock(d.toISOString());
}

/** 年月日：「2027/1/31」／"Jan 31, 2027" */
export function formatFullDate(v: Date | string | number): string {
  const d = toDate(v);
  if (getLocale() !== "zh-Hant") {
    const f = dtf({ year: "numeric", month: "short", day: "numeric" });
    if (f) {
      try {
        return f.format(d);
      } catch {
        /* 退回 core */
      }
    }
  }
  const [y, m, day] = formatDateFull(toDateKey(d)).split("/").map(Number);
  return `${y}/${m}/${day}`;
}
