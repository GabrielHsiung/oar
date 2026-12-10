/**
 * ───────────────────────── 推播的對外介面（M3） ─────────────────────────
 *
 *   import { useIncomingPoke, useIncomingPush, usePushStatus, enablePush, disablePush } from "@/features/push";
 *
 * - <PushProvider>（app/_layout.tsx 已掛）：權限、token 註冊、前景橫幅、點通知跳轉、拍完照片後問要不要開通知。
 * - useIncomingPush(handler)：App 在前景時收到的每一則通知（推播或 Realtime，同一則只來一次）。
 *     handler 回傳 true＝我處理了（不顯示預設的頂部橫幅）。最後掛上的先處理。
 * - useIncomingPoke(handler)：只收「敲一下」（有寄件人的 nudge）。社交畫面要顯示自己的敲一下橫幅
 *     （RN-UX §5.8「小明 敲了你一下 👋 一起出發吧！」，點了跳相機預選房間）就用這個並回傳 true。
 *     p.senderId、p.roomId、p.body（快速訊息）、p.route（"/?room=<id>"）都有。
 * - usePushStatus()：{ unsupported, permission, enabledPref, registered, busy }（設定頁用）。
 * - enablePush(userId)／disablePush()／openPushSettings()：設定頁的開關。
 * - openPushRoute(router, route)：照推播的 route 跳轉（相機用 dismissTo）。
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import { addIncomingHandler, pushStatus, type IncomingHandler, type IncomingPush, type PushStatus } from "./state";

export { PushProvider, openPushRoute } from "./PushProvider";
export { disablePush, enablePush, openPushSettings, type EnableResult } from "./actions";
export type { IncomingHandler, IncomingPush, PushStatus };

export function usePushStatus(): PushStatus {
  return useSyncExternalStore(pushStatus.subscribe, pushStatus.get);
}

/** App 在前景時收到的通知；回傳 true 就不顯示預設橫幅 */
export function useIncomingPush(handler: IncomingHandler, enabled = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!enabled) return;
    return addIncomingHandler((p) => ref.current(p));
  }, [enabled]);
}

/** 只收敲一下；回傳 true 就不顯示預設橫幅 */
export function useIncomingPoke(handler: (p: IncomingPush) => boolean | void, enabled = true) {
  useIncomingPush((p) => (p.isPoke ? handler(p) : false), enabled);
}
