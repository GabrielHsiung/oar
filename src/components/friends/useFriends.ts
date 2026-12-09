"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getMyRooms, getProfile, getTask, hiddenUsers, snapFeed, type FeedPost } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID, Profile, PrototypeState, Task, TaskSession } from "@/lib/types";

/** 限時動態看多久以內的照片 */
export const STORY_WINDOW_MS = 48 * 3600_000;

/* ───────── 「看過了」：localStorage oar:seenPost:<userId> = 看過的最新一則貼文時間（ISO） ───────── */

const seenKey = (userId: ID) => `oar:seenPost:${userId}`;
let seenVersion = 1;
const listeners = new Set<() => void>();
const bump = () => {
  seenVersion++;
  listeners.forEach((l) => l());
};

function subscribeSeen(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith("oar:seenPost:")) bump();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** 伺服器端與第一次 hydrate 時回 0：此時一律當作「都看過了」，避免畫面不一致 */
function useSeenVersion() {
  return useSyncExternalStore(
    subscribeSeen,
    () => seenVersion,
    () => 0,
  );
}

/** 看過這個人最新到哪一則（毫秒）；沒有紀錄為 0 */
export function readSeen(userId: ID): number {
  try {
    const v = localStorage.getItem(seenKey(userId));
    if (!v) return 0;
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : 0;
  } catch {
    return 0;
  }
}

/** 記下看到這則（只會往後推） */
export function markSeen(userId: ID, iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t) || t <= readSeen(userId)) return;
  try {
    localStorage.setItem(seenKey(userId), iso);
  } catch {
    /* 無痕模式存不了就算了 */
  }
  bump();
}

/* ───────── 朋友清單 ───────── */

export interface Friend {
  userId: ID;
  profile: Profile | undefined;
  /** 和我共享的進行中房間 */
  roomIds: ID[];
  /** 正在計時（含暫停中） */
  session: TaskSession | null;
  sessionTask: Task | undefined;
  /** 最近 48 小時的照片，舊到新（像限時動態） */
  stories: FeedPost[];
  /** 還沒看過的張數 */
  unseen: number;
  /** 最新一則照片時間（不限 48 小時）；沒有為 null */
  latestAt: string | null;
}

/** 每分鐘更新一次的「現在」，讓「3 小時前」、48 小時視窗跟著走 */
function useMinuteNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function computeFriends(s: PrototypeState, now: number, seenReady: boolean): Friend[] {
  const me = s.currentUserId;
  const rooms = getMyRooms(s).filter((r) => r.status === "active");
  const roomSet = new Set(rooms.map((r) => r.id));
  const byUser = new Map<ID, ID[]>();
  const hidden = hiddenUsers(s); // 封鎖（雙向）的人不出現在朋友列
  for (const m of s.members) {
    if (m.userId === me || !roomSet.has(m.roomId) || hidden.has(m.userId)) continue;
    const list = byUser.get(m.userId) ?? [];
    if (!list.includes(m.roomId)) list.push(m.roomId);
    byUser.set(m.userId, list);
  }
  if (!byUser.size) return [];

  const feed = snapFeed(s); // 新到舊
  const since = now - STORY_WINDOW_MS;
  const friends: Friend[] = [];
  for (const [userId, roomIds] of byUser) {
    const mine = feed.filter((p) => p.userId === userId);
    const stories = mine.filter((p) => Date.parse(p.createdAt) >= since).reverse();
    const seen = seenReady ? readSeen(userId) : Infinity;
    const session = s.sessions.find((x) => x.userId === userId && roomIds.includes(x.roomId)) ?? null;
    friends.push({
      userId,
      profile: getProfile(s, userId),
      roomIds,
      session,
      sessionTask: session ? getTask(s, session.taskId) : undefined,
      stories,
      unseen: stories.filter((p) => Date.parse(p.createdAt) > seen).length,
      latestAt: mine[0]?.createdAt ?? null,
    });
  }

  // 計時中 → 有新照片（新的在前）→ 其他（最近有拍的在前）
  const rank = (f: Friend) => (f.session ? 0 : f.unseen ? 1 : 2);
  return friends.sort((a, b) => rank(a) - rank(b) || (b.latestAt ?? "").localeCompare(a.latestAt ?? ""));
}

export function useFriends(): { friends: Friend[]; now: number } {
  const { state } = usePrototype();
  const version = useSeenVersion();
  const now = useMinuteNow();
  const friends = useMemo(() => computeFriends(state, now, version > 0), [state, now, version]);
  return { friends, now };
}

/** 有幾位朋友有還沒看過的照片（給底部導覽的小紅點） */
export function useUnseenCount(): number {
  const { friends } = useFriends();
  return friends.filter((f) => f.unseen > 0).length;
}
