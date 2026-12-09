/**
 * 刪除照片的 5 秒復原（RN-UX §4 Toast「可帶復原按鈕（5s）」、M2-4）。
 *
 * 按下「刪除」：貼文先從畫面拿掉（這裡記一筆），5 秒後才真的呼叫 actions.deleteRecord／deleteJournal。
 * 5 秒內按「復原」＝取消，什麼都沒寫入（離線、伺服器都不會看到）。
 * 一次只保留一筆：再刪下一張時，上一筆立刻送出。App 進背景時也立刻送出（不會因為被殺掉而沒刪）。
 */
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import type { Result } from "@paipai/core/store/actions";
import type { ID } from "@paipai/core/types";

export const UNDO_MS = 5000;

export interface PendingDelete {
  id: ID;
  label: string;
  commit: () => Result;
  onError?: (error: string) => void;
  /** 什麼時候到期（ms） */
  until: number;
}

let current: PendingDelete | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let hiddenIds: ReadonlySet<ID> = new Set();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function setHidden(next: Set<ID>) {
  hiddenIds = next;
}

function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  const job = current;
  current = null;
  if (!job) return;
  const r = job.commit();
  const next = new Set(hiddenIds);
  next.delete(job.id);
  setHidden(next);
  if (!r.ok) job.onError?.(r.error);
  emit();
}

/** 先藏起來，5 秒後刪 */
export function scheduleDelete(job: Omit<PendingDelete, "until">) {
  if (current) flush();
  current = { ...job, until: Date.now() + UNDO_MS };
  const next = new Set(hiddenIds);
  next.add(job.id);
  setHidden(next);
  timer = setTimeout(flush, UNDO_MS);
  emit();
}

/** 復原（5 秒內） */
export function undoDelete() {
  if (!current) return;
  if (timer) clearTimeout(timer);
  timer = null;
  const next = new Set(hiddenIds);
  next.delete(current.id);
  setHidden(next);
  current = null;
  emit();
}

AppState.addEventListener("change", (s) => {
  if (s !== "active") flush();
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** 正在等待刪除（還能復原）的貼文 id */
export function usePendingHidden(): ReadonlySet<ID> {
  return useSyncExternalStore(subscribe, () => hiddenIds);
}

export function usePendingDelete(): PendingDelete | null {
  return useSyncExternalStore(subscribe, () => current);
}
