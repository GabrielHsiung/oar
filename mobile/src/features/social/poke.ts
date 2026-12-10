/**
 * 敲一下（RN-UX §5.8）：要走哪個房間、對方的間隔設定還要等多久。
 * 規則和 core actions.nudge 一樣（0＝隨時、>0＝同一個人每 N 秒一次、-1＝不接受；封鎖的人不能敲）。
 */
import { useEffect, useState } from "react";
import type { ID, PrototypeState } from "@paipai/core/types";
import { tr } from "@/i18n";

export interface PokeTarget {
  userId: ID;
  roomIds: ID[];
  session?: { roomId: ID } | null;
}

/** 他正在計時的房間 → 他最近有動靜的共同房間 → 第一個共同房間 */
export function pokeRoomFor(s: PrototypeState, f: PokeTarget): ID | null {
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

export type PokeAvailability = { kind: "ok" } | { kind: "wait"; until: number } | { kind: "refuse" } | { kind: "blocked" } | { kind: "noRoom" };

export function pokeAvailability(s: PrototypeState, f: PokeTarget, now = Date.now()): PokeAvailability {
  const me = s.currentUserId;
  if (s.blocks.some((b) => b.blockerId === me && b.blockedId === f.userId)) return { kind: "blocked" };
  if (s.hiddenUserIds.includes(f.userId)) return { kind: "refuse" };
  if (!pokeRoomFor(s, f)) return { kind: "noRoom" };
  const gap = s.profiles.find((p) => p.id === f.userId)?.nudgeGapSeconds ?? 0;
  if (gap === -1) return { kind: "refuse" };
  if (gap > 0) {
    let last = 0;
    for (const n of s.notifications) {
      if (n.kind !== "nudge" || n.senderId !== me || n.targetUserId !== f.userId) continue;
      const t = Date.parse(n.createdAt);
      if (t > last) last = t;
    }
    const until = last + gap * 1000;
    if (until > now) return { kind: "wait", until };
  }
  return { kind: "ok" };
}

/** 「5 分鐘後可以再敲」「30 秒後可以再敲」 */
export function waitLabel(ms: number): string {
  const s = Math.max(1, Math.ceil(ms / 1000));
  if (s >= 3600) return tr("social.youCanKnockAgainIn", { ceil: Math.ceil(s / 3600) });
  if (s >= 60) return tr("social.youCanKnockAgainIn2", { ceil: Math.ceil(s / 60) });
  return tr("social.youCanKnockAgainIn3", { s });
}

/** 倒數用：每秒更新（只在有倒數時才開計時器） */
export function useCountdown(until: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until || until <= Date.now()) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= until) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [until]);
  return until ? Math.max(0, until - now) : 0;
}
