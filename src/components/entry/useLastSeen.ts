"use client";

import { useSyncExternalStore } from "react";

/**
 * 「上次打開這個房間」的時間（只存在這台瀏覽器）。
 * key：oar:lastSeenRoom:<roomId>，值是 ISO 時間字串。
 * 旅程頁點房間方塊時呼叫 markRoomSeen；方塊用 useLastSeen 判斷要不要顯示「新」。
 */
const PREFIX = "oar:lastSeenRoom:";
const EVENT = "oar:lastSeenRoom";

export const lastSeenKey = (roomId: string) => `${PREFIX}${roomId}`;

export function markRoomSeen(roomId: string, at: Date = new Date()) {
  try {
    window.localStorage.setItem(lastSeenKey(roomId), at.toISOString());
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // 無痕模式或儲存空間滿：不影響使用
  }
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** 回傳上次打開的 ISO 時間；從沒打開過（或伺服器端）為 null */
export function useLastSeen(roomId: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(lastSeenKey(roomId));
      } catch {
        return null;
      }
    },
    () => null,
  );
}
