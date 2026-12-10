import { coreLocale, coreMessages, fill, plural, type CoreLocale } from "./i18n";

/** 數字格式：1050 → 「1,050」；小數最多一位 */
export function formatNumber(n: number, locale: CoreLocale = coreLocale()): string {
  const rounded = Math.round(n * 10) / 10;
  return rounded.toLocaleString(coreMessages(locale).number.intl, { maximumFractionDigits: 1 });
}

/** 分鐘 → 「1 小時 20 分」「45 分鐘」 */
export function formatMinutes(minutes: number, locale: CoreLocale = coreLocale()): string {
  const t = coreMessages(locale).format;
  const total = Math.round(minutes);
  if (total < 60) return plural(t.minutes, total, locale);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? fill(plural(t.hours, h, locale), { h }) : fill(t.hoursMinutes, { h, m });
}

/** 秒 → 「00:25:08」計時器顯示 */
export function formatStopwatch(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

/** 時間型任務存的單位（資料庫裡的值，不是顯示文字） */
export const MINUTES_UNIT = "分鐘";

/**
 * 單位的顯示文字：系統存的單位（「分鐘」「次」「項」「個里程碑」…）依語言翻譯；
 * 使用者自己打的單位（「章」「頁」）照原樣。n 給英文分單複數。
 */
export function unitLabel(unit: string, n = 2, locale: CoreLocale = coreLocale()): string {
  const forms = coreMessages(locale).units[unit];
  if (!forms) return unit;
  return locale === "en" && n === 1 && forms.one !== undefined ? forms.one : forms.other;
}

/** 依單位顯示數值：分鐘用時數格式，其他用「35 章」（單位是使用者自己打的字，不翻譯） */
export function formatAmount(value: number, unit: string, locale: CoreLocale = coreLocale()): string {
  if (unit === MINUTES_UNIT) return formatMinutes(value, locale);
  return fill(coreMessages(locale).format.amount, { value: formatNumber(value, locale), unit: unitLabel(unit, value, locale) });
}

/** 0.6432 → 「64%」 */
export function formatPercent(ratio: number): string {
  return `${Math.floor(ratio * 100)}%`;
}
