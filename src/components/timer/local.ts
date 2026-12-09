"use client";

import { useSyncExternalStore } from "react";

/**
 * 計時器的「這台裝置」小狀態（番茄鐘階段、結束備註草稿），存在 localStorage，以 session id 分開。
 * 多個元件同時用時透過自訂事件同步；重新整理後仍會保留。
 */
const EVENT = "oar:timer-local";

export function readLocal<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 私密模式等寫不進去就算了 */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
}

function subscribe(cb: () => void) {
  const onStorage = () => cb();
  window.addEventListener(EVENT, onStorage);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onStorage);
    window.removeEventListener("storage", onStorage);
  };
}

/** 回傳 localStorage 原始字串（穩定的快照），由呼叫端自己 parse */
export function useLocalRaw(key: string | null): string | null {
  return useSyncExternalStore(
    subscribe,
    () => (key && typeof window !== "undefined" ? window.localStorage.getItem(key) : null),
    () => null,
  );
}

export const pomoKey = (sessionId: string) => `oar-pomo:${sessionId}`;
export const draftKey = (sessionId: string) => `oar-finish-draft:${sessionId}`;
export const POMO_PREFS_KEY = "oar-pomo-prefs";

/** 計時結束／取消後清掉這段計時的本機狀態 */
export function clearTimerLocal(sessionId: string | undefined): void {
  if (!sessionId) return;
  writeLocal(pomoKey(sessionId), null);
  writeLocal(draftKey(sessionId), null);
}

/** 沒有任何計時時，清掉留下來的番茄鐘／草稿（從相機頁抵達、別的裝置結束的計時都不會留垃圾） */
export function pruneTimerLocal(activeSessionId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    const stale = Object.keys(window.localStorage).filter(
      (k) => (k.startsWith("oar-pomo:") || k.startsWith("oar-finish-draft:")) && (!activeSessionId || !k.endsWith(`:${activeSessionId}`)),
    );
    for (const k of stale) window.localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}
