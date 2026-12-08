import { toDateKey } from "@/lib/dates";
import { snapFeed, type FeedPost } from "@/lib/selectors";
import type { ChatMessage, ID, PostKind, PrototypeState } from "@/lib/types";

/** 同一張照片的表情，彼此相隔 10 分鐘內就合成一顆泡泡 */
const REACT_GROUP_MS = 10 * 60_000;

/** 被互動的貼文：有照片的（照片動態裡的那張），或沒有照片的心得 */
export interface InteractionTarget {
  kind: PostKind;
  id: ID;
  roomId: ID;
  userId: ID;
  /** 照片貼文才有 */
  photo: FeedPost | null;
  /** 沒有照片時的摘要（心得內容） */
  excerpt: string;
}

export type Interaction =
  | {
      type: "react";
      id: string;
      createdAt: string;
      post: InteractionTarget;
      /** 依時間先後；同一人只算一次（取最後的表情） */
      reactors: { userId: ID; emoji: string }[];
    }
  | {
      type: "comment";
      id: string;
      createdAt: string;
      post: InteractionTarget;
      userId: ID;
      content: string;
    };

/**
 * 房間裡照片的互動（表情回應、回覆），轉成聊天時間軸裡的小系統泡泡。
 * 只收這個房間、還找得到（而且我看得到）的貼文；自己對自己貼文按的表情不顯示。
 */
export function roomInteractions(s: PrototypeState, roomId: ID): Interaction[] {
  const posts = new Map<string, InteractionTarget>();
  for (const p of snapFeed(s, roomId)) {
    posts.set(`${p.kind}:${p.id}`, { kind: p.kind, id: p.id, roomId, userId: p.userId, photo: p, excerpt: p.caption });
  }
  // 沒有照片的心得（分享給房間的，或我自己的）
  for (const j of s.journalEntries) {
    if (j.roomId !== roomId || j.photo || posts.has(`journal:${j.id}`)) continue;
    if (j.visibility !== "room" && j.userId !== s.currentUserId) continue;
    posts.set(`journal:${j.id}`, { kind: "journal", id: j.id, roomId, userId: j.userId, photo: null, excerpt: j.content });
  }
  const out: Interaction[] = [];

  const likes = s.postLikes
    .filter((l) => l.roomId === roomId && posts.has(`${l.targetKind}:${l.targetId}`))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const open = new Map<string, { group: Extract<Interaction, { type: "react" }>; lastAt: number }>();
  for (const l of likes) {
    const key = `${l.targetKind}:${l.targetId}`;
    const post = posts.get(key)!;
    if (l.userId === post.userId) continue;
    const at = new Date(l.createdAt).getTime();
    const cur = open.get(key);
    const reactor = { userId: l.userId, emoji: l.emoji || "❤️" };
    if (cur && at - cur.lastAt <= REACT_GROUP_MS) {
      cur.group.reactors = [...cur.group.reactors.filter((r) => r.userId !== l.userId), reactor];
      cur.lastAt = at;
      continue;
    }
    const group = { type: "react" as const, id: `react-${l.id}`, createdAt: l.createdAt, post, reactors: [reactor] };
    open.set(key, { group, lastAt: at });
    out.push(group);
  }

  for (const c of s.postComments) {
    if (c.roomId !== roomId) continue;
    const post = posts.get(`${c.targetKind}:${c.targetId}`);
    if (!post) continue;
    out.push({ type: "comment", id: `comment-${c.id}`, createdAt: c.createdAt, post, userId: c.userId, content: c.content });
  }

  return out;
}

export type TimelineRow =
  | { kind: "message"; key: string; message: ChatMessage; day: string | null; first: boolean; last: boolean }
  | { kind: "interaction"; key: string; item: Interaction; day: string | null };

const GROUP_GAP_MS = 5 * 60_000;

/**
 * 訊息＋照片互動依時間合併：插入日期分隔；同一人 5 分鐘內的連續訊息合成一組（中間夾了互動泡泡就斷開）。
 */
export function buildTimeline(messages: ChatMessage[], interactions: Interaction[]): TimelineRow[] {
  type Item = { at: string; m?: ChatMessage; i?: Interaction };
  const items: Item[] = [
    ...messages.map((m) => ({ at: m.createdAt, m })),
    ...interactions.map((i) => ({ at: i.createdAt, i })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const keys = items.map((x) => toDateKey(new Date(x.at)));
  const joined = (a: number, b: number) => {
    if (a < 0 || b >= items.length) return false;
    const x = items[a].m;
    const y = items[b].m;
    return (
      !!x &&
      !!y &&
      x.userId === y.userId &&
      keys[a] === keys[b] &&
      new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime() < GROUP_GAP_MS
    );
  };
  return items.map((x, n) => {
    const day = n === 0 || keys[n] !== keys[n - 1] ? keys[n] : null;
    return x.m
      ? { kind: "message", key: x.m.id, message: x.m, day, first: !joined(n - 1, n), last: !joined(n, n + 1) }
      : { kind: "interaction", key: x.i!.id, item: x.i!, day };
  });
}
