/**
 * 社交功能和資料層之間的一層薄薄的轉接：社交畫面只從這裡拿資料、動作與照片，
 * 資料層（mobile/src/data/store.tsx、mobile/src/lib/photos.ts）改內部實作時只要改這一個檔。
 *
 * - useSocialStore()：useStore() 的 state／actions／refresh，加上「還沒送出」的 id（SyncDot）。
 *   actions 名稱與簽名和網頁 live actions 相同（packages/core/src/store/actions.ts）：樂觀更新＋離線佇列。
 * - usePhoto(ref)：照片參照 → expo-image source（本機檔優先，cacheKey＝照片參照，簽名換了不重下載）。
 */
import type { PrototypeActions } from "@paipai/core/store/actions";
import type { PrototypeState } from "@paipai/core/types";
import { selectState, useData, useStore } from "@/data/store";
import { usePhotoSource, type PhotoSource } from "@/lib/photos";

/** 社交畫面會用到的動作（名稱與 core 相同） */
export type SocialActions = Pick<
  PrototypeActions,
  "react" | "toggleLike" | "addComment" | "deleteComment" | "nudge" | "deleteRecord" | "deleteJournal" | "report" | "blockUser" | "unblockUser" | "hideContent" | "removeMember"
>;

export interface SocialStore {
  /** 第一次登入、還沒有快照時資料層給的是 emptyState（不是 null）；保留 null 讓畫面能顯示骨架 */
  state: PrototypeState | null;
  actions: SocialActions;
  refresh: () => Promise<void>;
  /** 第一次登入、還沒有任何資料（快照也沒有）：顯示骨架 */
  loading: boolean;
  /** 還沒送出（離線佇列裡）的紀錄／留言／心得 id */
  pendingIds: ReadonlySet<string>;
}

const NO_PENDING: ReadonlySet<string> = new Set();

export function useSocialStore(): SocialStore {
  const s = useStore();
  const loading = useData((snap) => selectState(snap) === null);
  return { state: s.state, actions: s.actions, refresh: s.refresh, loading, pendingIds: s.sync?.pendingIds ?? NO_PENDING };
}

export type { PhotoSource };

/** 照片參照 → expo-image source（拿網址中為 null） */
export function usePhoto(ref: string | null | undefined): PhotoSource | null {
  return usePhotoSource(ref);
}
