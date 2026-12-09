import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";
import { AppState } from "react-native";
import { setUserTimeZone } from "@paipai/core/dates";
import { emptyState, loadTables } from "@paipai/core/store/supabase-backend";
import type { PrototypeState } from "@paipai/core/types";
import { useAuth } from "@/lib/auth";
import { readJSON, writeJSON } from "@/lib/storage";
import { supabase } from "@/lib/supabase";

/**
 * M0 資料層（唯讀）：用 @paipai/core 的 loadTables／mappers 讀 Supabase，
 * 得到和網頁版一模一樣的 PrototypeState，畫面用 core 的 selectors 計算。
 *
 * - 秒開：每次讀完寫進 MMKV；下次啟動同步讀出來先畫（不出現轉圈頁），再背景更新。
 * - 訂閱：useData(selector) 只在選到的值變了才重繪（useSyncExternalStore）。
 * - M1 會換成 core 的 actions＋outbox（樂觀寫入、離線佇列），這個檔的讀取部分保留。
 */

/** M0 需要的表（旅程牆、我）；聊天、通知、測驗等 M1/M2 再加 */
const TABLES = [
  "profiles",
  "rooms",
  "room_members",
  "tasks",
  "personal_goals",
  "task_sessions",
  "task_records",
  "checklist_items",
  "checklist_checks",
  "journal_entries",
  "blocks",
  "reports",
];

const SNAPSHOT_VERSION = 1;
const snapshotKey = (uid: string) => `snapshot:v${SNAPSHOT_VERSION}:${uid}`;

export type SyncStatus = "idle" | "loading" | "error";

interface Snapshot {
  state: PrototypeState | null;
  status: SyncStatus;
  /** 最後一次成功讀到伺服器的時間（ms） */
  syncedAt: number | null;
}

function createStore(initial: Snapshot) {
  let snap = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => snap,
    set: (patch: Partial<Snapshot>) => {
      snap = { ...snap, ...patch };
      listeners.forEach((l) => l());
    },
    /** 不通知訂閱者（render 中呼叫用；context 換值會讓大家重讀） */
    reset: (next: Snapshot) => {
      snap = next;
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}
type Store = ReturnType<typeof createStore>;

const StoreContext = createContext<{ store: Store; refresh: () => Promise<void> } | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const storeRef = useRef<Store | null>(null);
  if (!storeRef.current) storeRef.current = createStore({ state: null, status: "idle", syncedAt: null });
  const store = storeRef.current;
  const busy = useRef(false);

  // 換使用者：先同步讀快照（MMKV，<1ms），畫面立刻有東西
  const lastUser = useRef<string | null>(null);
  if (lastUser.current !== userId) {
    lastUser.current = userId;
    const cached = userId ? readJSON<{ state: PrototypeState; syncedAt: number }>(snapshotKey(userId)) : null;
    store.reset({ state: cached?.state ?? null, syncedAt: cached?.syncedAt ?? null, status: "idle" });
    const me = cached?.state.profiles.find((p) => p.id === userId);
    setUserTimeZone(me?.timezone ?? null);
  }

  const refresh = useCallback(async () => {
    if (!userId || busy.current) return;
    busy.current = true;
    store.set({ status: "loading" });
    try {
      const part = await loadTables(supabase, TABLES);
      if (lastUser.current !== userId) return;
      const state: PrototypeState = { ...emptyState(userId), ...part, currentUserId: userId };
      const me = state.profiles.find((p) => p.id === userId);
      setUserTimeZone(me?.timezone ?? null);
      const syncedAt = Date.now();
      store.set({ state, status: "idle", syncedAt });
      writeJSON(snapshotKey(userId), { state, syncedAt });
    } catch {
      store.set({ status: "error" });
    } finally {
      busy.current = false;
    }
  }, [userId, store]);

  // 登入後讀一次；回到前景時（超過 30 秒沒更新）再讀
  useEffect(() => {
    if (!userId) return;
    void refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      const at = store.get().syncedAt;
      if (!at || Date.now() - at > 30_000) void refresh();
    });
    return () => sub.remove();
  }, [userId, refresh, store]);

  const value = useMemo(() => ({ store, refresh }), [store, refresh]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function useStoreContext() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useData 要放在 DataProvider 裡");
  return ctx;
}

/**
 * 訂閱一部分資料：selector 回傳的值（Object.is）變了才重繪。
 * selector 要回傳穩定的參考（原始值、state 裡原本的物件，或 core 有 memo 的 selector）。
 */
export function useData<T>(selector: (snap: Snapshot) => T): T {
  const { store } = useStoreContext();
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}

export function useRefresh() {
  return useStoreContext().refresh;
}

export const selectState = (s: Snapshot) => s.state;
export const selectStatus = (s: Snapshot) => s.status;
