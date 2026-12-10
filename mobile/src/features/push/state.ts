/**
 * 推播的狀態與事件（給 PushProvider 和畫面共用；不碰原生模組，方便測試）。
 *
 * - 推播狀態（設定頁）：pushStatus.get()／subscribe() → usePushStatus()
 * - 前景收到的通知（推播或 Realtime）：emitIncoming(p) → 訂閱者（useIncomingPush）先處理，
 *   都沒處理（回傳 true）才顯示預設的 App 內橫幅。
 */
import type { PushChannel, PushPermission, PushUnsupportedReason } from "@/lib/push";

/* ───────────────────────── 狀態 ───────────────────────── */

export interface PushStatus {
  /** null＝支援；否則是不支援的原因 */
  unsupported: PushUnsupportedReason | null;
  /** 系統權限（還沒讀到時 null） */
  permission: PushPermission | null;
  /** 使用者沒有在設定裡關掉 */
  enabledPref: boolean;
  /** 這台裝置的 token 已經存到伺服器（＝現在會收到推播） */
  registered: boolean;
  /** 正在開／關 */
  busy: boolean;
}

function createStore<T>(initial: T) {
  let value = initial;
  const ls = new Set<() => void>();
  return {
    get: () => value,
    set: (patch: Partial<T>) => {
      value = { ...value, ...patch };
      ls.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      ls.add(l);
      return () => {
        ls.delete(l);
      };
    },
  };
}

export const pushStatus = createStore<PushStatus>({ unsupported: null, permission: null, enabledPref: true, registered: false, busy: false });

/* ───────────────────────── 前景通知 ───────────────────────── */

export interface IncomingPush {
  /** notifications.id（同一則從推播和 Realtime 都來時只處理一次） */
  id: string;
  source: "push" | "realtime";
  /** nudge／started／done／chat／posted */
  kind: string;
  /** join_request／join_approved／join_rejected／quiz／friend_posted；一般通知 null */
  topic: string | null;
  roomId: string | null;
  senderId: string | null;
  title: string;
  body: string;
  /** 點了要去的 App 內路徑；null＝不跳轉 */
  route: string | null;
  channel: PushChannel;
  /** 是敲一下（有寄件人的 nudge） */
  isPoke: boolean;
}

/** 回傳 true＝我處理了（例如社交畫面自己顯示敲一下的橫幅），不要再顯示預設橫幅 */
export type IncomingHandler = (p: IncomingPush) => boolean | void;

const handlers: IncomingHandler[] = [];
let fallback: ((p: IncomingPush) => void) | null = null;
const seen = new Set<string>();

export function addIncomingHandler(h: IncomingHandler): () => void {
  handlers.push(h);
  return () => {
    const i = handlers.indexOf(h);
    if (i >= 0) handlers.splice(i, 1);
  };
}

/** PushProvider 設定預設橫幅 */
export function setIncomingFallback(f: ((p: IncomingPush) => void) | null) {
  fallback = f;
}

/** 同一個 id 只處理一次；最後註冊的訂閱者先處理 */
export function emitIncoming(p: IncomingPush): void {
  if (seen.has(p.id)) return;
  seen.add(p.id);
  if (seen.size > 500) seen.delete(seen.values().next().value as string);
  for (let i = handlers.length - 1; i >= 0; i--) {
    try {
      if (handlers[i](p) === true) return;
    } catch {
      /* 訂閱者出錯不影響其他人 */
    }
  }
  fallback?.(p);
}

/** 已經處理過（Realtime 讀回來的舊通知不要再跳） */
export function markIncomingSeen(id: string) {
  seen.add(id);
}

export function channelFor(kind: string, topic: string | null, senderId: string | null): PushChannel {
  if (topic === "friend_posted") return "friend_posted";
  if (kind === "nudge" && senderId) return "poke";
  if (kind === "nudge" && !topic) return "reminder";
  return "social";
}
