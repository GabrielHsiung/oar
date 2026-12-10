import { todayKey } from "@paipai/core/dates";
import { snapFeed } from "@paipai/core/selectors";
import type { PrototypeState } from "@paipai/core/types";
import { storage } from "@/lib/storage";

/** 動態看過的時間（ms）：動態分頁在前景時寫入 MMKV（FeedScreen） */
export const FEED_SEEN_KEY = "feed:seenAt";

/** 別人拍的、還沒看過的貼文數（分頁列「動態」的小紅點）；沒有記錄時＝今天別人拍的 */
export function unseenFeedCount(state: PrototypeState): number {
  const seen = storage.getNumber(FEED_SEEN_KEY);
  const today = todayKey();
  let n = 0;
  for (const p of snapFeed(state)) {
    if (p.userId === state.currentUserId) continue;
    if (seen ? Date.parse(p.createdAt) > seen : p.date === today) n++;
  }
  return n;
}
