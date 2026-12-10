/**
 * 拍拍 App 的多語系（i18n）。
 *
 *   import { tr, useT } from "@/i18n";
 *   tr("settings.language.title")                      // 「語言」／"Language"
 *   tr("room.members", { count: 3 })                   // 單複數：count 決定用 one／other
 *   tr("toast.saved", { name: "早起" })                 // 「{name}」帶入參數
 *
 * - 元件裡用 `const { tr } = useT()`（語言一換就重畫）；元件外（Toast 的文字、通知、小工具）直接用 `tr`，
 *   會拿到「現在」的語言。
 * - 語言檔：src/i18n/locales/<語言>/<功能>.ts；繁體中文（zh-Hant）是原文，型別從它推出來，
 *   其他語言檔少一個 key 會讓 tsc 失敗。新增語言的步驟見 docs/RN.md「多語系」。
 * - 語言怎麼決定：設定（跟隨系統／繁體中文／English，存在這台裝置）→ 手機的語言清單 → 英文。
 * - 模組最上層的常數（例如選項清單）用 `localized(() => [...])`：每次語言變了會重新算一次。
 */
import { useCallback, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import * as Localization from "expo-localization";
import { createMMKV } from "react-native-mmkv";
import { setCoreLocale } from "@paipai/core/i18n";
import { storage } from "@/lib/storage";
import { DEMO } from "@/data/demo-flag";
import { LOCALES, matchDeviceLocale, type AppLocale, type Messages } from "./locales";
import type { Leaves, Params, Plural } from "./types";

export type { AppLocale } from "./locales";
export { LOCALES, APP_LOCALES } from "./locales";

export type MessageKey = Leaves<Messages>;
export type LanguagePref = "system" | AppLocale;

/* ───────── 偏好（這台裝置；登出 clearAll 主 MMKV 時不會被清掉） ───────── */

const prefs = createMMKV({ id: "paipai-prefs" });
const PREF_KEY = "lang";
/** 舊版（只有繁體中文時）存在主 MMKV 的 key：「zh-TW」「system」 */
const LEGACY_KEY = "oar:lang";

function readPref(): LanguagePref {
  let raw = prefs.getString(PREF_KEY);
  if (raw === undefined) {
    try {
      const legacy = storage.getString(LEGACY_KEY);
      if (legacy === "zh-TW") raw = "zh-Hant";
      else if (legacy === "system") raw = "system";
      if (raw) prefs.set(PREF_KEY, raw);
    } catch {
      /* 讀不到就跟隨系統 */
    }
  }
  // 示範建置（EXPO_PUBLIC_DEMO=1，自動化測試用）沒選過語言時用繁體中文（模擬器的系統語言是英文）
  return raw && (raw === "system" || raw in LOCALES) ? (raw as LanguagePref) : DEMO ? "zh-Hant" : "system";
}

function deviceLocale(): AppLocale {
  try {
    return matchDeviceLocale(Localization.getLocales());
  } catch {
    return "en";
  }
}

/* ───────── 現在的語言 ───────── */

let pref: LanguagePref = readPref();
let current: AppLocale = pref === "system" ? deviceLocale() : pref;
setCoreLocale(current);
const listeners = new Set<() => void>();

function apply(next: AppLocale) {
  if (next === current) return;
  current = next;
  setCoreLocale(next);
  translators.clear();
  listeners.forEach((l) => l());
}

/** 手機語言改了（跟隨系統時）：回到前景時重新讀一次 */
AppState.addEventListener("change", (s) => {
  if (s === "active" && pref === "system") apply(deviceLocale());
});

export function getLocale(): AppLocale {
  return current;
}

export function getLanguagePref(): LanguagePref {
  return pref;
}

export function setLanguagePref(next: LanguagePref) {
  pref = next;
  prefs.set(PREF_KEY, next);
  apply(next === "system" ? deviceLocale() : next);
  prefListeners.forEach((l) => l());
}

/** 語言變了就通知（推播頻道名稱之類「不是畫面」的東西要跟著更新時用） */
export function onLocaleChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const prefListeners = new Set<() => void>();
const subscribePref = (l: () => void) => {
  prefListeners.add(l);
  return () => prefListeners.delete(l);
};

/** 現在的語言；語言一換，用到它的元件就重畫 */
export function useLocale(): AppLocale {
  return useSyncExternalStore(subscribe, getLocale, getLocale);
}

export function useLanguagePref(): [LanguagePref, (v: LanguagePref) => void] {
  const value = useSyncExternalStore(subscribePref, getLanguagePref, getLanguagePref);
  return [value, useCallback((v: LanguagePref) => setLanguagePref(v), [])];
}

/* ───────── 翻譯 ───────── */

function lookup(locale: AppLocale, key: string): string | Plural | undefined {
  let node: unknown = LOCALES[locale];
  for (const part of key.split(".")) {
    if (node && typeof node === "object") node = (node as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof node === "string" || (node && typeof node === "object" && "other" in node) ? (node as string | Plural) : undefined;
}

const pluralRules = new Map<string, { select: (n: number) => string }>();
function pluralCategory(locale: AppLocale, n: number): string {
  let rules = pluralRules.get(locale);
  if (!rules) {
    try {
      // Hermes 沒有 Intl.PluralRules 時退回簡單規則（英文 1＝one，其他 other）
      rules = typeof Intl !== "undefined" && "PluralRules" in Intl ? new Intl.PluralRules(LOCALES[locale].meta.intl) : undefined;
    } catch {
      rules = undefined;
    }
    rules ??= { select: (x: number) => (x === 1 ? "one" : "other") };
    pluralRules.set(locale, rules);
  }
  return rules.select(n);
}

function format(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k] ?? "") : m));
}

/** 指定語言翻譯（例如語言選單裡每個選項用自己的語言寫） */
export function trIn(locale: AppLocale, key: MessageKey, params?: Params): string {
  const node = lookup(locale, key) ?? (locale !== "zh-Hant" ? lookup("zh-Hant", key) : undefined);
  if (node === undefined) {
    if (__DEV__) console.warn(`[i18n] missing key ${key}`);
    return key;
  }
  if (typeof node === "string") return format(node, params);
  // 單複數看 count；沒有 count 就看第一個數字參數（「{fresh} 張新照片」）
  const raw = params?.count ?? Object.values(params ?? {}).find((v) => typeof v === "number");
  const count = Number(raw ?? 0);
  const cat = pluralCategory(locale, count) as keyof Plural;
  return format(node[cat] ?? node.other, params);
}

/** 用現在的語言翻譯 */
export function tr(key: MessageKey, params?: Params): string {
  return trIn(current, key, params);
}

const translators = new Map<AppLocale, typeof tr>();
function translatorFor(locale: AppLocale): typeof tr {
  let fn = translators.get(locale);
  if (!fn) {
    fn = (key, params) => trIn(locale, key, params);
    translators.set(locale, fn);
  }
  return fn;
}

/** 元件用：`const { tr, locale } = useT()`；tr 的身分跟著語言變（useMemo／React Compiler 也會跟著重算） */
export function useT(): { tr: typeof tr; locale: AppLocale } {
  const locale = useLocale();
  return { tr: translatorFor(locale), locale };
}

const MONTH_KEYS = ["dates.mon1", "dates.mon2", "dates.mon3", "dates.mon4", "dates.mon5", "dates.mon6", "dates.mon7", "dates.mon8", "dates.mon9", "dates.mon10", "dates.mon11", "dates.mon12"] as const;

/** 月份縮寫（1–12）："Dec"／「12 月」 */
export function monthShort(month: number): string {
  return tr(MONTH_KEYS[(month - 1 + 12) % 12]);
}

/** Intl 用的語言標籤（"zh-TW"、"en-US"） */
export function intlLocale(locale: AppLocale = current): string {
  return LOCALES[locale].meta.intl;
}

/**
 * 模組最上層的「有文字的常數」：`export const OPTIONS = localized(() => [{ label: tr("…") }])`。
 * 用起來跟原本的陣列／物件一樣（map、find、[key]、length…），語言變了會重算。
 */
export function localized<T extends object>(factory: () => T): T {
  const cache = new Map<AppLocale, T>();
  const get = (): T => {
    let v = cache.get(current);
    if (!v) {
      v = factory();
      cache.set(current, v);
    }
    return v;
  };
  const first = get();
  return new Proxy(first, {
    get: (_t, prop) => {
      const target = get() as Record<string | symbol, unknown>;
      const value = target[prop];
      return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
    has: (_t, prop) => prop in get(),
    ownKeys: () => Reflect.ownKeys(get()),
    getOwnPropertyDescriptor: (_t, prop) => {
      const d = Reflect.getOwnPropertyDescriptor(get(), prop);
      // Proxy 規則：target 上不可設定的屬性（陣列的 length）要照實回報
      if (d && !Reflect.getOwnPropertyDescriptor(first, prop)?.configurable) return Reflect.getOwnPropertyDescriptor(first, prop);
      if (d) d.configurable = true;
      return d;
    },
  });
}

export { localizeError } from "./errors";
