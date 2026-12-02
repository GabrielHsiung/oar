"use client";

import { useEffect } from "react";
import { celebrate } from "./celebrate";
import { todayKey } from "./dates";
import { dayStatus, roomStreak, STREAK_MILESTONES, type DayStatus } from "./selectors";
import { usePrototype } from "./store/prototype-store";
import type { ID, PrototypeState } from "./types";

/** 這一天算不算進連續天數（規則與 roomStreak 一致） */
export function dayCounts(st: DayStatus): boolean {
  return st.doneCount > 0 || (st.total === 0 && st.anyActivity);
}

/** 今天已經算進連續天數了嗎（火焰亮起） */
export function todayCounted(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId): boolean {
  return dayCounts(dayStatus(s, roomId, userId, todayKey()));
}

const KEY = "oar:streak-celebrated";

function readSeen(): Set<string> {
  try {
    const raw = window.localStorage.getItem(KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeSeen(seen: Set<string>) {
  try {
    // 只留最近 200 筆，避免無限長大
    window.localStorage.setItem(KEY, JSON.stringify([...seen].slice(-200)));
  } catch {
    /* 私密模式等寫不進去就算了 */
  }
}

/**
 * 🔥 連續天數達到里程碑（STREAK_MILESTONES）且今天有算進去時，放一次大煙火。
 * 同一個房間、同一個數字、同一天只慶祝一次（localStorage 記）。掛在房間首頁。
 */
export function useStreakCelebration(roomId: ID) {
  const { state } = usePrototype();
  const room = state.rooms.find((r) => r.id === roomId);
  const isMember = state.members.some((m) => m.roomId === roomId && m.userId === state.currentUserId);
  const n = room && isMember && room.status === "active" ? roomStreak(state, roomId) : 0;
  const counted = n > 0 && todayCounted(state, roomId);

  useEffect(() => {
    if (!counted || !STREAK_MILESTONES.includes(n)) return;
    const id = `${roomId}:${n}:${todayKey()}`;
    const seen = readSeen();
    if (seen.has(id)) return;
    seen.add(id);
    writeSeen(seen);
    // 等頁面與其他小慶祝先跑完，再放大的
    const t = window.setTimeout(() => celebrate("big", `連續 ${n} 天！🔥`), 600);
    return () => window.clearTimeout(t);
  }, [roomId, n, counted]);
}
