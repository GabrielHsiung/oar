/**
 * 伺服器／共用邏輯（@paipai/core）回傳的錯誤訊息是繁體中文：顯示前在這裡換成現在的語言。
 *
 * - 對照表就是語言檔的 `errors` 命名空間：zh-Hant 的值＝原文（core 的 fail(…)、live-engine、
 *   supabase-backend 的訊息、資料庫 raise exception 的訊息），其他語言是翻譯。
 * - 原文裡的 {v0}、{v} 是可變的部分（數字、名稱）：比對時當成萬用字元，抓到的值帶進翻譯。
 * - 不認得的訊息照原樣回傳（App 自己的文字本來就已經是現在的語言）。
 * - Toast 會自動經過這裡（src/ui/Toast.tsx），所以 `toast(r.error)` 不用自己轉。
 */
import { LOCALES } from "./locales";
import { getLocale, trIn, type MessageKey } from "./index";

type Matcher = { key: string; names: string[]; re: RegExp };

let exact: Map<string, string> | null = null;
let patterns: Matcher[] = [];

function build() {
  exact = new Map();
  patterns = [];
  for (const [key, zh] of Object.entries(LOCALES["zh-Hant"].errors)) {
    if (typeof zh !== "string" || key.startsWith("dur")) continue;
    if (!/\{\w+\}/.test(zh)) {
      exact.set(zh, key);
      continue;
    }
    const names: string[] = [];
    const src = zh
      .split(/(\{\w+\})/)
      .map((part) => {
        const m = /^\{(\w+)\}$/.exec(part);
        if (m) {
          names.push(m[1]);
          return "(.+?)";
        }
        return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      })
      .join("");
    patterns.push({ key, names, re: new RegExp(`^${src}$`) });
  }
}

/** 「10 分鐘」「1 小時」「30 秒」（敲一下的間隔）→ 現在的語言 */
function localizeDuration(v: string): string {
  // i18n-exempt: parses the Chinese durations inside server messages
  const m = /^(\d+) ?(小時|分鐘|秒)$/.exec(v.trim());
  if (!m) return v;
  const key = m[2] === "小時" ? "errors.durHours" : m[2] === "分鐘" ? "errors.durMinutes" : "errors.durSeconds"; // i18n-exempt: same
  return trIn(getLocale(), key, { n: m[1] });
}

export function localizeError(msg: string): string;
export function localizeError(msg: string | null | undefined): string | null | undefined;
export function localizeError(msg: string | null | undefined): string | null | undefined {
  if (!msg) return msg;
  const locale = getLocale();
  if (locale === "zh-Hant") return msg;
  if (!exact) build();
  const text = msg.trim();
  const key = exact!.get(text);
  if (key) return trIn(locale, `errors.${key}` as MessageKey);
  for (const p of patterns) {
    const m = p.re.exec(text);
    if (!m) continue;
    const params: Record<string, string> = {};
    p.names.forEach((n, i) => (params[n] = localizeDuration(m[i + 1])));
    return trIn(locale, `errors.${p.key}` as MessageKey, params);
  }
  return msg;
}
