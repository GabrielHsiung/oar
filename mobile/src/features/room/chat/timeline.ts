/**
 * 聊天時間軸（網頁 components/chat/interactions.ts＋format.ts＋mentions.ts 的原生版，純函式）：
 * - roomInteractions：房間照片被按表情／留言 → 置中小灰行（同一張照片 10 分鐘內的表情合成一顆）
 * - buildTimeline：訊息＋互動依時間合併、插日期分隔、同一人 3 分鐘內的連續訊息合成一組
 * - splitMentions／activeMentionQuery／filterMembers：@提及
 */
import { addDays, toDateKey, todayKey, fromDateKey } from "@paipai/core/dates";
import { snapFeed, type FeedPost } from "@paipai/core/selectors";
import type { ChatMessage, ID, PostKind, Profile, PrototypeState } from "@paipai/core/types";
import { localized, tr } from "@/i18n";

const REACT_GROUP_MS = 10 * 60_000;
const GROUP_GAP_MS = 3 * 60_000;

export interface InteractionTarget {
  kind: PostKind;
  id: ID;
  roomId: ID;
  userId: ID;
  photo: FeedPost | null;
  excerpt: string;
}

export type Interaction =
  | { type: "react"; id: string; createdAt: string; post: InteractionTarget; reactors: { userId: ID; emoji: string }[] }
  | { type: "comment"; id: string; createdAt: string; post: InteractionTarget; userId: ID; content: string };

export function roomInteractions(s: PrototypeState, roomId: ID, hidden: Set<ID>): Interaction[] {
  const posts = new Map<string, InteractionTarget>();
  for (const p of snapFeed(s, roomId)) posts.set(`${p.kind}:${p.id}`, { kind: p.kind, id: p.id, roomId, userId: p.userId, photo: p, excerpt: p.caption });
  for (const j of s.journalEntries) {
    if (j.roomId !== roomId || j.photo || posts.has(`journal:${j.id}`)) continue;
    if (j.visibility !== "room" && j.userId !== s.currentUserId) continue;
    posts.set(`journal:${j.id}`, { kind: "journal", id: j.id, roomId, userId: j.userId, photo: null, excerpt: j.content });
  }
  const out: Interaction[] = [];
  const likes = s.postLikes
    .filter((l) => l.roomId === roomId && !hidden.has(l.userId) && posts.has(`${l.targetKind}:${l.targetId}`))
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
    if (c.roomId !== roomId || hidden.has(c.userId)) continue;
    const post = posts.get(`${c.targetKind}:${c.targetId}`);
    if (!post) continue;
    out.push({ type: "comment", id: `comment-${c.id}`, createdAt: c.createdAt, post, userId: c.userId, content: c.content });
  }
  return out;
}

export type TimelineRow =
  | { kind: "day"; key: string; label: string }
  | { kind: "message"; key: string; message: ChatMessage; first: boolean; last: boolean }
  | { kind: "interaction"; key: string; item: Interaction };

const WEEK = localized(() => [tr("common.sun"), tr("common.mon"), tr("common.tue"), tr("common.wed"), tr("common.thu"), tr("common.fri"), tr("common.sat")]);

/** 「今天」「昨天」「12/8 週一」（跨年加年份） */
export function chatDayLabel(dayKey: string, now: Date = new Date()): string {
  const today = todayKey(now);
  if (dayKey === today) return tr("common.today");
  if (dayKey === addDays(today, -1)) return tr("roomChat.yesterday");
  const d = fromDateKey(dayKey);
  const [y, m, day] = dayKey.split("-").map(Number);
  return tr("roomChat.dayLabel", { year: y === now.getFullYear() ? "" : tr("roomChat.yearPart", { year: y }), m, day, w: WEEK[d.getDay()] });
}

/** 由舊到新；日期分隔本身也是一列（FlashList 好回收） */
export function buildTimeline(messages: ChatMessage[], interactions: Interaction[]): TimelineRow[] {
  type Item = { at: string; m?: ChatMessage; i?: Interaction };
  const items: Item[] = [...messages.map((m) => ({ at: m.createdAt, m })), ...interactions.map((i) => ({ at: i.createdAt, i }))].sort((a, b) =>
    a.at.localeCompare(b.at),
  );
  const keys = items.map((x) => toDateKey(new Date(x.at)));
  const joined = (a: number, b: number) => {
    if (a < 0 || b >= items.length) return false;
    const x = items[a].m;
    const y = items[b].m;
    return !!x && !!y && x.userId === y.userId && keys[a] === keys[b] && new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime() < GROUP_GAP_MS;
  };
  const out: TimelineRow[] = [];
  items.forEach((x, n) => {
    if (n === 0 || keys[n] !== keys[n - 1]) out.push({ kind: "day", key: `day-${keys[n]}`, label: chatDayLabel(keys[n]) });
    if (x.m) out.push({ kind: "message", key: x.m.id, message: x.m, first: !joined(n - 1, n), last: !joined(n, n + 1) });
    else out.push({ kind: "interaction", key: x.i!.id, item: x.i! });
  });
  return out;
}

export type MentionPart = { kind: "text"; text: string } | { kind: "mention"; text: string; userId: string };

export function splitMentions(content: string, people: Pick<Profile, "id" | "displayName">[]): MentionPart[] {
  if (!content.includes("@") || people.length === 0) return [{ kind: "text", text: content }];
  const sorted = people.filter((p) => p.displayName).sort((a, b) => b.displayName.length - a.displayName.length);
  const parts: MentionPart[] = [];
  let buf = "";
  let i = 0;
  while (i < content.length) {
    if (content[i] === "@") {
      const hit = sorted.find((p) => content.startsWith(p.displayName, i + 1));
      if (hit) {
        if (buf) parts.push({ kind: "text", text: buf });
        buf = "";
        const text = `@${hit.displayName}`;
        parts.push({ kind: "mention", text, userId: hit.id });
        i += text.length;
        continue;
      }
    }
    buf += content[i];
    i += 1;
  }
  if (buf) parts.push({ kind: "text", text: buf });
  return parts;
}

export function activeMentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf("@");
  if (at < 0) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (/\s/.test(query) || query.length > 30) return null;
  return { start: at, query };
}

export function filterMembers<T extends Pick<Profile, "displayName">>(people: T[], query: string): T[] {
  const q = query.toLowerCase();
  if (!q) return people;
  const starts: T[] = [];
  const contains: T[] = [];
  for (const p of people) {
    const n = p.displayName.toLowerCase();
    if (n.startsWith(q)) starts.push(p);
    else if (n.includes(q)) contains.push(p);
  }
  return [...starts, ...contains];
}

export const RECALL_MS = 5 * 60_000;
