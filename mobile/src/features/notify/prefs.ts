/**
 * 推播偏好（M4）：分類開關、勿擾時段、每日上限、推播文字的語言。
 *
 * - 伺服器：public.push_prefs（讀自己那一列）＋ RPC set_push_prefs(p)（合併 categories、驗證欄位）。
 *   規則都在資料庫（supabase/migrations/20261224000000_m4_push_prefs_queue.sql）：這裡只讀寫設定。
 * - 畫面先用上次讀到的值（MMKV `paipai-push-prefs`，登出不清），讀到伺服器的再更新；改了先樂觀更新，失敗就還原。
 * - 示範模式：只存在 MMKV。
 */
import { useEffect, useSyncExternalStore } from "react";
import { createMMKV } from "react-native-mmkv";
import { DEMO } from "@/data/demo-flag";
import { getLocale, onLocaleChange } from "@/i18n";
import { supabase } from "@/lib/supabase";

export type PushCategory = "interact" | "friends" | "streak" | "recap" | "journey";
export const PUSH_CATEGORIES: PushCategory[] = ["interact", "friends", "streak", "recap", "journey"];

export interface PushPrefs {
  categories: Record<PushCategory, boolean>;
  quietEnabled: boolean;
  /** "HH:MM" */
  quietStart: string;
  quietEnd: string;
  dailyCap: number;
}

export const DEFAULT_PUSH_PREFS: PushPrefs = {
  categories: { interact: true, friends: true, streak: true, recap: true, journey: true },
  quietEnabled: true,
  quietStart: "22:00",
  quietEnd: "08:00",
  dailyCap: 3,
};

export const DAILY_CAPS = [1, 2, 3, 5] as const;

const mmkv = createMMKV({ id: "paipai-push-prefs" });
const K = { prefs: "prefs", locale: "locale", user: "user" } as const;

interface Row {
  categories: Record<string, boolean> | null;
  quiet_enabled: boolean;
  quiet_start: string;
  quiet_end: string;
  daily_cap: number;
  locale: string | null;
}

const hhmm = (t: string | null | undefined, fallback: string) => (t && /^\d{2}:\d{2}/.test(t) ? t.slice(0, 5) : fallback);

function fromRow(r: Row | null): PushPrefs {
  if (!r) return DEFAULT_PUSH_PREFS;
  const cats = { ...DEFAULT_PUSH_PREFS.categories };
  for (const c of PUSH_CATEGORIES) if (typeof r.categories?.[c] === "boolean") cats[c] = r.categories[c];
  return {
    categories: cats,
    quietEnabled: r.quiet_enabled ?? true,
    quietStart: hhmm(r.quiet_start, DEFAULT_PUSH_PREFS.quietStart),
    quietEnd: hhmm(r.quiet_end, DEFAULT_PUSH_PREFS.quietEnd),
    dailyCap: r.daily_cap ?? DEFAULT_PUSH_PREFS.dailyCap,
  };
}

function readCache(): PushPrefs | null {
  try {
    const raw = mmkv.getString(K.prefs);
    if (!raw) return null;
    const p = JSON.parse(raw) as PushPrefs;
    return { ...DEFAULT_PUSH_PREFS, ...p, categories: { ...DEFAULT_PUSH_PREFS.categories, ...p.categories } };
  } catch {
    return null;
  }
}

/* ───────── store ───────── */

interface State {
  prefs: PushPrefs;
  /** 讀到伺服器的值了（示範模式一開始就是 true） */
  loaded: boolean;
}

let state: State = { prefs: readCache() ?? DEFAULT_PUSH_PREFS, loaded: DEMO };
const listeners = new Set<() => void>();
function set(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.prefs) mmkv.set(K.prefs, JSON.stringify(next.prefs));
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

let loading: Promise<void> | null = null;
export function loadPushPrefs(force = false): Promise<void> {
  if (DEMO) return Promise.resolve();
  if (loading && !force) return loading;
  loading = (async () => {
    const { data, error } = await supabase.from("push_prefs").select("categories, quiet_enabled, quiet_start, quiet_end, daily_cap, locale").maybeSingle();
    if (error) {
      // 伺服器還沒有這張表（migration 還沒套用）或離線：照快取／預設顯示
      set({ loaded: true });
      return;
    }
    set({ prefs: fromRow(data as Row | null), loaded: true });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

export function usePushPrefs(): State {
  useEffect(() => {
    void loadPushPrefs(true);
  }, []);
  return useSyncExternalStore(subscribe, () => state);
}

function toPayload(p: Partial<PushPrefs>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (p.categories) out.categories = p.categories;
  if (p.quietEnabled !== undefined) out.quiet_enabled = p.quietEnabled;
  if (p.quietStart) out.quiet_start = p.quietStart;
  if (p.quietEnd) out.quiet_end = p.quietEnd;
  if (p.dailyCap !== undefined) out.daily_cap = p.dailyCap;
  return out;
}

/** 改設定：先更新畫面，送失敗就還原。回傳 null＝成功；否則是錯誤訊息 */
export async function savePushPrefs(patch: Partial<PushPrefs>): Promise<string | null> {
  const before = state.prefs;
  const next: PushPrefs = { ...before, ...patch, categories: { ...before.categories, ...(patch.categories ?? {}) } };
  set({ prefs: next });
  if (DEMO) return null;
  const { error } = await supabase.rpc("set_push_prefs", { p: toPayload(patch) });
  if (error) {
    set({ prefs: before });
    return error.message;
  }
  return null;
}

/** 推播文字用 App 的語言：語言換了（或第一次）才送 */
export async function syncPushLocale(): Promise<void> {
  if (DEMO) return;
  const locale = getLocale();
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id ?? null;
  if (!uid) return;
  if (mmkv.getString(K.locale) === locale && mmkv.getString(K.user) === uid) return;
  const { error } = await supabase.rpc("set_push_prefs", { p: { locale } });
  if (!error) {
    mmkv.set(K.locale, locale);
    mmkv.set(K.user, uid);
  }
}

// 語言換了：推播文字也跟著換
onLocaleChange(() => {
  void syncPushLocale();
});
