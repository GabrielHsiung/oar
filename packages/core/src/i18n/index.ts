/**
 * core 的語言（給 App 用；網頁不呼叫 setCoreLocale，所以一直是繁體中文，行為不變）。
 *
 * core 產生的使用者文字（日期、時間長度、排程、方案賣點、相框名稱、敲一下快選、每日一句）都從這裡的
 * 語言表拿：`zh-Hant.ts` 是原文，`en.ts` 是英文。新增語言：
 *   1. 複製 en.ts 成 <locale>.ts（例如 ja.ts），型別是 CoreMessages，少一個 key tsc 就會失敗
 *   2. 在下面的 CORE_MESSAGES 加一行
 *   3. 每日一句的英文在 encourage.ts（ENCOURAGEMENT_TEXT）；新語言照同樣的格式補上，沒補的會用英文
 *
 * 每個函式都可以直接傳 locale；沒傳就用 setCoreLocale 設定的（預設 zh-Hant）。
 */
import { zhHant } from "./zh-Hant";
import { en } from "./en";

export type CoreMessages = typeof zhHant;

export const CORE_MESSAGES = {
  "zh-Hant": zhHant,
  en,
} satisfies Record<string, CoreMessages>;

export type CoreLocale = keyof typeof CORE_MESSAGES;

export const DEFAULT_CORE_LOCALE: CoreLocale = "zh-Hant";

let current: CoreLocale = DEFAULT_CORE_LOCALE;

export function isCoreLocale(v: unknown): v is CoreLocale {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(CORE_MESSAGES, v);
}

/** App 切換語言時呼叫；不認得的語言（core 還沒有翻譯）先用英文 */
export function setCoreLocale(locale: string) {
  current = isCoreLocale(locale) ? locale : "en";
}

export function coreLocale(): CoreLocale {
  return current;
}

export function coreMessages(locale: CoreLocale = current): CoreMessages {
  return CORE_MESSAGES[locale] ?? CORE_MESSAGES[DEFAULT_CORE_LOCALE];
}

/** 「{n} 分鐘」→ 帶入參數 */
export function fill(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

/** 英文單複數：只有 en 有 one／other 兩種，中文只用 other */
export function plural(forms: { one?: string; other: string }, n: number, locale: CoreLocale = current): string {
  const t = locale === "en" && n === 1 && forms.one ? forms.one : forms.other;
  return fill(t, { n });
}
