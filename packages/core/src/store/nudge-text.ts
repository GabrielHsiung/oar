import { coreLocale, coreMessages, type CoreLocale } from "../i18n";

/** 敲一下的預設文字與快選（繁體中文原文；App 依語言用 defaultNudge()／nudgePresets()） */
export const DEFAULT_NUDGE = "敲敲～今天也一起加油！";
export const NUDGE_PRESETS = ["敲敲～今天也一起加油！", "等你一起出發 ⛵", "今天的進度還好嗎？", "我先開始囉，你也來！"];

export function defaultNudge(locale: CoreLocale = coreLocale()): string {
  return coreMessages(locale).nudge.default;
}

export function nudgePresets(locale: CoreLocale = coreLocale()): string[] {
  return coreMessages(locale).nudge.presets;
}
