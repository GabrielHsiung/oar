"use client";

import { useCallback } from "react";
import { useToast } from "@/components/ui/Toast";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, PrototypeState } from "@/lib/types";
import type { Friend } from "./useFriends";
import { haptics } from "@/lib/haptics";

/**
 * 敲一下要走哪個房間：他正在計時的房間 → 他最近有動靜（紀錄、照片、聊天、活動）的共同房間 → 第一個共同房間
 */
export function pokeRoomFor(s: PrototypeState, f: Friend): ID | null {
  if (f.session && f.roomIds.includes(f.session.roomId)) return f.session.roomId;
  const shared = new Set(f.roomIds);
  let best: { roomId: ID; at: string } | null = null;
  const consider = (roomId: ID, userId: ID, at: string) => {
    if (userId !== f.userId || !shared.has(roomId)) return;
    if (!best || at > best.at) best = { roomId, at };
  };
  for (const a of s.activities) consider(a.roomId, a.userId, a.createdAt);
  for (const r of s.records) consider(r.roomId, r.userId, r.createdAt);
  for (const j of s.journalEntries) consider(j.roomId, j.userId, j.createdAt);
  for (const m of s.messages) consider(m.roomId, m.userId, m.createdAt);
  return (best as { roomId: ID } | null)?.roomId ?? f.roomIds[0] ?? null;
}

/** 敲一下：回傳是否成功；失敗會用 toast 顯示對方設定擋下來的原因 */
export function usePoke() {
  const { state, actions } = usePrototype();
  const toast = useToast();
  return useCallback(
    (f: Friend, body?: string): boolean => {
      const name = f.profile?.displayName ?? "夥伴";
      const roomId = pokeRoomFor(state, f);
      if (!roomId) {
        toast("你們目前沒有共同的房間", "info");
        return false;
      }
      const r = actions.nudge(roomId, f.userId, body);
      if (!r.ok) {
        toast(r.error, "info");
        return false;
      }
      haptics.success();
      toast(body ? `幫${name}加油了 👋` : `敲了${name}一下 👋`, "success");
      return true;
    },
    [state, actions, toast],
  );
}
