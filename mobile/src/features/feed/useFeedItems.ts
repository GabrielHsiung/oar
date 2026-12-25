/**
 * 「大家的瞬間」的資料：core snapFeed（已排除封鎖、檢舉、私人任務）→ 每張卡片要畫的東西。
 *
 * 效能重點（RN-UX §5.5、§8）：資料任何地方一變，snapFeed 會產生新的物件；這裡用「簽名」比對，
 * 內容沒變的卡片沿用上一次的同一個物件 → React.memo 的卡片完全不重繪（只有被按讚的那張會）。
 */
import { useMemo, useRef } from "react";
import { frameOf, type FrameId } from "@paipai/core/frames";
import { commentsOf, getRoom, reactionsOf, snapFeed, type FeedPost } from "@paipai/core/selectors";
import type { ID, Profile, PrototypeState } from "@paipai/core/types";
import type { ReactionSummary } from "@/features/social/ReactionBar";
import { tr } from "@/i18n";

export interface FeedItem {
  id: ID;
  type: "photo" | "timer";
  post: FeedPost;
  author: Profile | undefined;
  mine: boolean;
  /** 「讀經 · 閱讀」 */
  label: string;
  frame: FrameId | null;
  reactions: ReactionSummary[];
  /** 「小明、小華 和其他 3 人」 */
  names: string;
  replies: number;
  /** 最新兩則留言（IG 式預覽） */
  preview: { id: ID; name: string; content: string }[];
  /** 我的表情（沒有＝null） */
  myEmoji: string | null;
  /** 還沒送出（離線佇列裡的照片） */
  pending: boolean;
  sig: string;
}

export function reactorNames(rs: ReactionSummary[], profiles: Map<ID, Profile>, me: ID): string {
  const ids: ID[] = [];
  for (const r of rs) for (const u of r.userIds) if (!ids.includes(u)) ids.push(u);
  // 我放最前面
  ids.sort((a, b) => (a === me ? -1 : b === me ? 1 : 0));
  const named = ids.slice(0, 2).map((u) => (u === me ? tr("common.me") : (profiles.get(u)?.displayName ?? tr("common.members"))));
  const rest = ids.length - named.length;
  return rest > 0 ? tr("feed.andOthers", { join: named.join(tr("common.listSeparator")), rest }) : named.join(tr("common.listSeparator"));
}

const isPendingRef = (ref: string | null | undefined) => !!ref && (ref.startsWith("pending:") || ref.startsWith("file:"));

export function useFeedItems(state: PrototypeState | null, roomId: ID | null, hidden: ReadonlySet<ID>, pendingIds: ReadonlySet<ID>): FeedItem[] {
  const cache = useRef(new Map<ID, FeedItem>());
  return useMemo(() => {
    if (!state) return [];
    const me = state.currentUserId;
    const profiles = new Map(state.profiles.map((p) => [p.id, p]));
    const posts = snapFeed(state, roomId ?? undefined);
    const next = new Map<ID, FeedItem>();
    const out: FeedItem[] = [];
    for (const post of posts) {
      if (hidden.has(post.id)) continue;
      const author = profiles.get(post.userId);
      const room = roomId ? null : getRoom(state, post.roomId);
      const label = [room?.name, post.task?.title].filter(Boolean).join(" · ");
      const frame = frameOf(author);
      const reactions = reactionsOf(state, post.kind, post.id);
      const comments = commentsOf(state, post.kind, post.id);
      const replies = comments.length;
      const preview = comments.slice(-2).map((cm) => ({
        id: cm.id,
        name: cm.userId === me ? tr("common.me") : (profiles.get(cm.userId)?.displayName ?? tr("common.members")),
        content: cm.content,
      }));
      const myEmoji = reactions.find((r) => r.mine)?.emoji ?? null;
      const names = reactions.length ? reactorNames(reactions, profiles, me) : "";
      const pending = pendingIds.has(post.id) || isPendingRef(post.photo) || isPendingRef(post.startPhoto);
      const sig = [
        post.photo,
        post.caption,
        post.startPhoto,
        post.startCaption,
        post.minutes,
        post.createdAt,
        author?.displayName,
        author?.avatarPhoto,
        author?.avatarTone,
        frame,
        label,
        replies,
        preview.map((x) => x.id + x.name + x.content).join("~"),
        names,
        pending,
        reactions.map((r) => `${r.emoji}${r.count}${r.mine ? "m" : ""}`).join(","),
      ].join("|");
      const prev = cache.current.get(post.id);
      const item: FeedItem =
        prev && prev.sig === sig
          ? prev
          : { id: post.id, type: post.startPhoto ? "timer" : "photo", post, author, mine: post.userId === me, label, frame, reactions, names, replies, preview, myEmoji, pending, sig };
      next.set(post.id, item);
      out.push(item);
    }
    cache.current = next;
    // 自己還沒送出的放最上面（RN-UX §5.5 狀態）
    const pend = out.filter((i) => i.pending && i.mine);
    return pend.length ? [...pend, ...out.filter((i) => !(i.pending && i.mine))] : out;
  }, [state, roomId, hidden, pendingIds]);
}
