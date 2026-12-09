/**
 * 朋友列與限時動態的資料（網頁 src/components/friends/useFriends.ts 的原生版）。
 *
 * - 朋友＝和我在同一個進行中房間的人（封鎖／被封鎖的人不出現：core hiddenUsers）。
 * - 限時動態＝最近 24 小時的照片（舊 → 新，像 IG）；正在計時的人最後多一張 LIVE 卡。
 * - 看過的照片記在 MMKV `story:seen:<photoId>`（RN-UX §5.7），重開 App 環仍是灰的。
 * - 排序（RN-UX §5.1）：計時中 → 有新照片沒看 → 看過 → 今天還沒拍。只在資料或分鐘變了才重算。
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getMyRooms, getProfile, getTask, hiddenUsers, snapFeed, type FeedPost } from "@paipai/core/selectors";
import type { ID, Profile, PrototypeState, Task, TaskSession } from "@paipai/core/types";
import { storage } from "@/lib/storage";
import { usePendingHidden } from "@/features/social/pendingDelete";

export const STORY_WINDOW_MS = 24 * 3600_000;

/* ───────── 看過了（MMKV） ───────── */

const seenKey = (photoId: ID) => `story:seen:${photoId}`;
let seenVersion = 1;
const listeners = new Set<() => void>();
const bump = () => {
  seenVersion++;
  listeners.forEach((l) => l());
};

export function isSeen(postId: ID): boolean {
  try {
    return storage.getString(seenKey(postId)) === "1";
  } catch {
    return false;
  }
}

/** 記下看過這張（限時動態每顯示一張就呼叫） */
export function markSeen(postId: ID) {
  if (isSeen(postId)) return;
  try {
    storage.set(seenKey(postId), "1");
  } catch {
    /* 存不了就算了 */
  }
  bump();
}

function useSeenVersion() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => seenVersion,
  );
}

/* ───────── 朋友 ───────── */

export type RingState = "live" | "new" | "seen" | "none";

export interface Friend {
  userId: ID;
  profile: Profile | undefined;
  /** 和我共享的進行中房間 */
  roomIds: ID[];
  /** 正在計時（含暫停中） */
  session: TaskSession | null;
  sessionTask: Task | undefined;
  /** 最近 24 小時的照片，舊到新 */
  stories: FeedPost[];
  unseen: number;
  ring: RingState;
  /** 最新一則照片時間；沒有為 null */
  latestAt: string | null;
}

function buildFriend(s: PrototypeState, userId: ID, roomIds: ID[], feed: FeedPost[], since: number, hidden: ReadonlySet<ID>): Friend {
  const mine = feed.filter((p) => p.userId === userId && !hidden.has(p.id));
  const stories = mine.filter((p) => Date.parse(p.createdAt) >= since).reverse();
  const session = s.sessions.find((x) => x.userId === userId && (roomIds.length === 0 || roomIds.includes(x.roomId))) ?? null;
  const unseen = stories.filter((p) => !isSeen(p.id)).length;
  const ring: RingState = session ? "live" : unseen ? "new" : stories.length ? "seen" : "none";
  return {
    userId,
    profile: getProfile(s, userId),
    roomIds,
    session,
    sessionTask: session ? getTask(s, session.taskId) : undefined,
    stories,
    unseen,
    ring,
    latestAt: mine[0]?.createdAt ?? null,
  };
}

const RANK: Record<RingState, number> = { live: 0, new: 1, seen: 2, none: 3 };

export function computeFriends(s: PrototypeState, now: number, hidden: ReadonlySet<ID>): { me: Friend; friends: Friend[] } {
  const meId = s.currentUserId;
  const rooms = getMyRooms(s).filter((r) => r.status === "active");
  const roomSet = new Set(rooms.map((r) => r.id));
  const byUser = new Map<ID, ID[]>();
  const blocked = hiddenUsers(s);
  for (const m of s.members) {
    if (m.userId === meId || !roomSet.has(m.roomId) || blocked.has(m.userId)) continue;
    const list = byUser.get(m.userId) ?? [];
    if (!list.includes(m.roomId)) list.push(m.roomId);
    byUser.set(m.userId, list);
  }
  const feed = snapFeed(s); // 新到舊（已排除封鎖、檢舉）
  const since = now - STORY_WINDOW_MS;
  const friends: Friend[] = [];
  for (const [userId, roomIds] of byUser) friends.push(buildFriend(s, userId, roomIds, feed, since, hidden));
  friends.sort((a, b) => RANK[a.ring] - RANK[b.ring] || (b.latestAt ?? "").localeCompare(a.latestAt ?? ""));
  const me = buildFriend(s, meId, [...roomSet], feed, since, hidden);
  // 自己的照片不算「沒看過」
  me.unseen = 0;
  me.ring = me.session ? "live" : me.stories.length ? "seen" : "none";
  return { me, friends };
}

/** 每分鐘更新一次的「現在」（「12 分鐘前」、24 小時視窗跟著走） */
export function useMinuteNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const EMPTY = { me: null as Friend | null, friends: [] as Friend[] };

export function useFriends(state: PrototypeState | null): { me: Friend | null; friends: Friend[]; now: number } {
  const version = useSeenVersion();
  const now = useMinuteNow();
  const hidden = usePendingHidden();
  const out = useMemo(() => (state ? computeFriends(state, now, hidden) : EMPTY), [state, now, version, hidden]);
  return { ...out, now };
}

/** 看限時動態的順序：從朋友列（不含沒照片也沒計時的人）＋可能的「我」 */
export function storyQueue(me: Friend | null, friends: Friend[], startUserId: ID): Friend[] {
  const withContent = friends.filter((f) => f.stories.length || f.session);
  if (me && startUserId === me.userId) return me.stories.length || me.session ? [me] : [];
  const start = withContent.find((f) => f.userId === startUserId);
  if (!start) {
    const f = friends.find((x) => x.userId === startUserId);
    return f && (f.stories.length || f.session) ? [f] : [];
  }
  return withContent;
}
