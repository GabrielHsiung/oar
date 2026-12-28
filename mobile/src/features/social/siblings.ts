import type { FeedPost } from "@paipai/core/selectors";
import type { CommentTarget } from "./CommentsSheet";

/** 一串照片 → 大圖模式可以左右滑的清單 */
export function toTargets(posts: readonly FeedPost[]): CommentTarget[] {
  return posts.filter((p) => !!p.photo).map((p) => ({ kind: p.kind, id: p.id, roomId: p.roomId, userId: p.userId, photo: p.photo, caption: p.caption, large: true }));
}
