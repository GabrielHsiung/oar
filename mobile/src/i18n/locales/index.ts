/**
 * 語言登記表。新增語言（例如簡體中文 zh-Hans、日文 ja）：
 *   1. 複製 locales/en/ 成 locales/<語言>/，把每個檔案的文字換掉（型別是 Messages，少 key 會 tsc 失敗）
 *   2. 在下面 LOCALES 加一行；需要的話調整 matchDeviceLocale（例如簡體：script Hans 或地區 CN／SG）
 *   3. 設定 › 語言 會自動多一個選項（用 meta.nativeName 顯示）
 *   4. core 的文字（packages/core/src/i18n）也補一份；沒補的話 core 先用英文
 */
import type { Locale } from "expo-localization";
import { zhHant } from "./zh-Hant";
import { en } from "./en";

export type Messages = typeof zhHant;

export const LOCALES = {
  "zh-Hant": zhHant,
  en,
} satisfies Record<string, Messages>;

export type AppLocale = keyof typeof LOCALES;

/** 設定頁的選項順序 */
export const APP_LOCALES = Object.keys(LOCALES) as AppLocale[];

function has(tag: string): tag is AppLocale {
  return Object.prototype.hasOwnProperty.call(LOCALES, tag);
}

/**
 * 手機的語言清單（偏好順序）→ App 的語言：
 * - zh-TW／zh-HK／zh-MO／zh-Hant → 繁體中文；其他中文（zh-CN、zh-Hans…）有 zh-Hans 之後才分開，現在也是繁體中文
 * - 其他語言：完全相同（ja、en）→ 用它；都沒有 → 英文
 */
export function matchDeviceLocale(locales: readonly Pick<Locale, "languageTag" | "languageCode" | "languageScriptCode" | "regionCode">[]): AppLocale {
  for (const l of locales) {
    const lang = (l.languageCode ?? l.languageTag.split("-")[0] ?? "").toLowerCase();
    if (!lang) continue;
    if (lang === "zh") {
      const script = l.languageScriptCode ?? (/-(Hans|Hant)\b/i.exec(l.languageTag)?.[1] ?? null);
      const region = (l.regionCode ?? "").toUpperCase();
      const simplified = script ? /hans/i.test(script) : region === "CN" || region === "SG";
      if (simplified && has("zh-Hans")) return "zh-Hans" as AppLocale;
      return "zh-Hant";
    }
    if (has(l.languageTag)) return l.languageTag;
    if (has(lang)) return lang;
  }
  return "en";
}
