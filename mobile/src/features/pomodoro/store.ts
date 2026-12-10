/**
 * 番茄鐘的本機狀態（MMKV，主 MMKV：登出 clearAll 時一起清掉）。
 *
 * - `pomo:s:<sessionId>`：這段計時的番茄鐘狀態（PomoState）。
 * - `pomo:prefs`：上次用的專注／休息分鐘、自動開始下一輪（新的計時沿用）。
 * - `pomo:task:<taskId>`：這個任務上次是「一般」還是「番茄」（任務卡右上切換；下次開始就照這個）。
 *
 * 多個畫面（相機的計時疊層、房間的任務卡、PomodoroDriver）共用同一份：get() 回傳穩定的物件，
 * 有寫入才通知（useSyncExternalStore 用）。
 */
import { useSyncExternalStore } from "react";
import { readJSON, storage, writeJSON } from "@/lib/storage";
import { DEFAULT_PREFS, clampBreak, clampWork, type PomoMode, type PomoPrefs, type PomoState } from "./model";

const K = {
  prefs: "pomo:prefs",
  session: (id: string) => `pomo:s:${id}`,
  task: (id: string) => `pomo:task:${id}`,
} as const;

const listeners = new Set<() => void>();
const cache = new Map<string, PomoState | null>();
let prefsCache: PomoPrefs | null = null;
let version = 0;

const emit = () => {
  version++;
  listeners.forEach((l) => l());
};

export function subscribePomo(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function readPrefs(): PomoPrefs {
  if (prefsCache) return prefsCache;
  const p = readJSON<Partial<PomoPrefs>>(K.prefs) ?? {};
  prefsCache = {
    work: clampWork(p.work ?? DEFAULT_PREFS.work),
    brk: clampBreak(p.brk ?? DEFAULT_PREFS.brk),
    auto: p.auto ?? DEFAULT_PREFS.auto,
  };
  return prefsCache;
}

function writePrefs(p: PomoPrefs) {
  prefsCache = p;
  writeJSON(K.prefs, p);
}

/** 這段計時存著的狀態（沒存過＝null） */
export function readSession(sessionId: string): PomoState | null {
  if (cache.has(sessionId)) return cache.get(sessionId)!;
  const raw = readJSON<PomoState>(K.session(sessionId));
  const st = raw && raw.sessionId === sessionId ? { ...DEFAULT_PREFS, ...raw } : null;
  cache.set(sessionId, st);
  return st;
}

/** 存這段計時的狀態；長度與自動開始也記成下次的預設 */
export function writeSession(st: PomoState) {
  const prev = readSession(st.sessionId);
  if (prev && JSON.stringify(prev) === JSON.stringify(st)) return;
  cache.set(st.sessionId, st);
  writeJSON(K.session(st.sessionId), st);
  const p = readPrefs();
  if (p.work !== st.work || p.brk !== st.brk || p.auto !== st.auto) writePrefs({ work: st.work, brk: st.brk, auto: st.auto });
  emit();
}

/** 任務上次用的模式（沒設過＝一般） */
export function readTaskMode(taskId: string): PomoMode {
  return storage.getString(K.task(taskId)) === "pomo" ? "pomo" : "free";
}

export function writeTaskMode(taskId: string, mode: PomoMode) {
  if (readTaskMode(taskId) === mode) return;
  storage.set(K.task(taskId), mode);
  emit();
}

/** 計時結束之後：刪掉不是現在這段的狀態（MMKV 不會越積越多） */
export function pruneSessions(keepId: string | null) {
  let changed = false;
  for (const key of storage.getAllKeys()) {
    if (!key.startsWith("pomo:s:")) continue;
    const id = key.slice("pomo:s:".length);
    if (id === keepId) continue;
    storage.remove(key);
    cache.delete(id);
    changed = true;
  }
  if (changed) emit();
}

/** 訂閱：store 有變動就重繪（回傳值只用來觸發，內容請用 read*） */
export function usePomoVersion(): number {
  return useSyncExternalStore(subscribePomo, () => version);
}
