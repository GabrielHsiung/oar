/**
 * ───────────────────────── 資料層的對外介面（M1，給所有畫面用） ─────────────────────────
 *
 *   import { useStore, useData, useActions, useSync, useRefresh } from "@/data/store";
 *   import { savePendingPhoto, usePhotoUri, usePhotoSource } from "@/lib/photos";
 *
 *   const { state, actions, refresh, sync } = useStore();
 *
 * - state: PrototypeState（和網頁版同一個型別；@paipai/core 的 selectors 直接用）。
 *   還沒登入／第一次登入還沒讀到時是 emptyState（陣列都是空的，不會是 null）。
 * - actions: PrototypeActions（名稱與簽名＝網頁正式模式的 actions，@paipai/core/store/actions）。
 *   全部是**樂觀**的：同步回傳 Result（{ ok } 或 { ok: false, error }），畫面立刻更新，
 *   寫入排進待送佇列（MMKV），離線也先成功、關 App 再開仍在、連上後依序送出。
 *     計時：startTimer(roomId, taskId, { photo, note }) → start_timer_v3（前端 id＋按下的時間，離線開始也準）
 *           pauseTimer／resumeTimer／cancelTimer → RPC；finishTimer(opts) → finish_timer_v3（前端紀錄 id）
 *           或（離線結束）cancel_timer＋直接寫入手機算的紀錄。
 *     其他：addRecord、toggleSimpleCheck、react、toggleLike、addComment、nudge、sendReaction、saveJournal、
 *           sendMessage、markNotificationsRead、blockUser、report…（差異寫入）。
 *     需要伺服器回答的（joinRoom、requestJoin、fetchPublicRooms、submitFeedback、deleteAccount）回傳 Promise，
 *     離線時直接回 { ok: false, error }。
 *   照片：先 `const ref = await savePendingPhoto(fileUri, roomId)`（存到 App 資料夾，回傳 pending: 參照），
 *   再把 ref 放進 action 的 photo；佇列送那筆之前會先上傳，參照自動換成 sb:（畫面不閃）。
 * - refresh(): 下拉重整。等佇列送完後整份重讀（最多等 8 秒；離線時直接結束）。
 * - sync: { pending, online, syncing, lastError?, blocked, noData, pendingIds, clockOffsetMs, retry(), discard(key) }
 *     clockOffsetMs＝伺服器時鐘 − 裝置時鐘（HTTP Date 標頭、區間交集估計，約 ±0.5 秒內；不知道時 0）。
 *     我的計時（state.sessions）存的是伺服器時鐘：經過時間請用
 *     sessionElapsedSeconds(session, new Date(Date.now() + sync.clockOffsetMs))，或 serverNow()。
 *     pending＝還沒送出的筆數；online＝NetInfo；syncing＝正在送；lastError＝最近一次失敗原因；
 *     pendingIds＝還沒送出的資料列 id（record／message／comment／session…，SyncDot 用 pendingIds.has(id)）；
 *     retry()＝立刻重送＋重讀；discard(key)＝使用者手動刪掉一筆（key 來自 useOutboxJobs()）。
 *
 * - useData(selector)：只訂閱一部分（selector 收到 { state, status, syncedAt, sync, error }），選到的值
 *   （Object.is）變了才重繪。要效能時用這個，不要在大列表的每一格用 useStore()。
 * - useActions()：只拿 actions（穩定參考，不會因為資料變動而重繪）。
 * - useSync()：只訂閱同步狀態。useSyncError(cb)：同步失敗（被丟掉的寫入、讀不到）時呼叫 cb(message)。
 * - Realtime：登入後訂閱所有表，1.2 秒內的變更合併、只重讀變動的表；App 到背景時取消訂閱，
 *   回前景／網路恢復時重新訂閱＋整份重讀＋送佇列。
 *
 * 實作：@paipai/core/store/live-engine（和網頁 live-sync.ts 同一套語意的平台無關版本）
 *       ＋ outbox-core（佇列）＋ pending-photos（離線照片），App 端注入 MMKV、NetInfo、AppState、expo-file-system。
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { randomUUID } from "expo-crypto";
import { setUserTimeZone } from "@paipai/core/dates";
import type { PrototypeActions } from "@paipai/core/store/actions";
import { buildEngineActions, LiveEngine, type EngineSyncStatus } from "@paipai/core/store/live-engine";
import type { StoredJob } from "@paipai/core/store/outbox-core";
import { emptyState } from "@paipai/core/store/supabase-backend";
import type { PrototypeState } from "@paipai/core/types";
import { useAuth } from "@/lib/auth";
import { photoUploader, setPhotoUser } from "@/lib/photos";
import { supabase } from "@/lib/supabase";
import { serverClock } from "./clock";
import { flagStore, jobStore, snapshotStore } from "./local";
import { isForeground, isOnline, onForegroundChange, onOnlineChange } from "./net";
import { tr } from "@/i18n";
import { DEMO } from "./demo-flag";

/**
 * 示範模式（EXPO_PUBLIC_DEMO=1，見 demo-flag.ts／demo.ts）：不連 Supabase，資料＝core 的示範 seed＋本機套用的 actions。
 * 寫成「常數條件裡的 require」：一般建置時打包器會把這段整個拿掉（示範資料與範例照片不會進一般版）。
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const demoModule = process.env.EXPO_PUBLIC_DEMO === "1" ? (require("./demo") as typeof import("./demo")) : null;

export type { CreateRoomInput, FinishTimerOptions, JoinResult, NewTaskInput, PrototypeActions, Result } from "@paipai/core/store/actions";

/** M0 相容：idle／loading（第一次讀、沒有快照）／error（最近一次讀取失敗） */
export type SyncStatus = "idle" | "loading" | "error";

export interface Sync extends EngineSyncStatus {
  retry: () => void;
  /** 手動刪掉一筆還沒送出的（正在送的那筆不能刪，回傳 false） */
  discard: (key: string) => boolean;
}

export interface Snapshot {
  /** null＝還沒有任何資料（第一次登入、還沒讀到）；useStore() 會換成 emptyState */
  state: PrototypeState | null;
  status: SyncStatus;
  /** 最後一次成功讀到伺服器的時間（ms） */
  syncedAt: number | null;
  sync: Sync;
  /** 最近一次同步錯誤（id 每次不同） */
  error: { id: number; message: string } | null;
}

export interface Store {
  state: PrototypeState;
  actions: PrototypeActions;
  refresh: () => Promise<void>;
  sync: Sync;
}

function createSnapshotStore(initial: Snapshot) {
  let snap = initial;
  let muted = false;
  const listeners = new Set<() => void>();
  return {
    get: () => snap,
    set: (patch: Partial<Snapshot>) => {
      snap = { ...snap, ...patch };
      if (!muted) listeners.forEach((l) => l());
    },
    /** render 中呼叫（換使用者時同步讀快照）：不通知訂閱者，子元件 render 時自然讀到新值 */
    silently: (fn: () => void) => {
      muted = true;
      try {
        fn();
      } finally {
        muted = false;
      }
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
type SnapStore = ReturnType<typeof createSnapshotStore>;

interface Ctx {
  store: SnapStore;
  /** 示範模式是 null */
  engine: LiveEngine | null;
  actions: PrototypeActions;
  refresh: () => Promise<void>;
}

const StoreContext = createContext<Ctx | null>(null);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 「今天」依我設定的時區：每次拿到新 state 先設好 */
function syncTimeZone(state: PrototypeState | null) {
  if (!state) return;
  setUserTimeZone(state.profiles.find((p) => p.id === state.currentUserId)?.timezone ?? null);
}

function createEngine(store: SnapStore) {
  let errorId = 0;
  return new LiveEngine(
    supabase,
    {
      onState: (state) => {
        syncTimeZone(state);
        store.set({ state });
      },
      onStatus: ({ loading }) => {
        if (loading) store.set({ status: "loading" });
        else if (store.get().status === "loading") store.set({ status: "idle" });
      },
      onReload: (ok) => {
        store.set(ok ? { status: "idle", syncedAt: Date.now() } : { status: "error" });
      },
      onError: (message) => {
        store.set({ error: { id: ++errorId, message } });
      },
      onSync: (s) => {
        store.set({ sync: { ...s, retry: store.get().sync.retry, discard: store.get().sync.discard } });
      },
    },
    {
      jobStore,
      snapshots: snapshotStore,
      flags: flagStore,
      photos: photoUploader,
      newId: () => randomUUID(),
      isOnline,
      isForeground,
    },
  );
}

const idleSync = (): Sync => ({
  online: isOnline(),
  pending: 0,
  syncing: false,
  blocked: false,
  noData: false,
  pendingIds: new Set(),
  clockOffsetMs: 0,
  retry: () => {},
  discard: () => false,
});

function createLiveCtx(): Ctx {
  const store = createSnapshotStore({ state: null, status: "idle", syncedAt: null, error: null, sync: idleSync() });
  const engine = createEngine(store);
  store.set({ sync: { ...store.get().sync, retry: () => engine.retryNow(), discard: (key) => engine.outbox.discard(key) } });
  const actions = buildEngineActions(engine);
  const refresh = async () => {
    if (!engine.currentUser) return;
    if (!isOnline()) {
      await wait(400);
      return;
    }
    await Promise.all([Promise.race([engine.reloadNow().catch(() => {}), wait(8000)]), wait(400)]);
  };
  return { store, engine, actions, refresh };
}

/** 示範模式：狀態來自 demo.ts 的單例（MMKV），沒有引擎、永遠「已同步」 */
function createDemoCtx(m: NonNullable<typeof demoModule>): Ctx {
  syncTimeZone(m.demo.get());
  const store = createSnapshotStore({ state: m.demo.get(), status: "idle", syncedAt: Date.now(), error: null, sync: { ...idleSync(), online: true } });
  m.demo.subscribe((state) => {
    syncTimeZone(state);
    store.set({ state, syncedAt: Date.now() });
  });
  return { store, engine: null, actions: m.demoActions(), refresh: () => wait(600) };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { ready, userId } = useAuth();
  const [ctx] = useState<Ctx>(() => (DEMO && demoModule ? createDemoCtx(demoModule) : createLiveCtx()));
  const { store, engine } = ctx;

  // 換使用者：render 中同步讀快照（MMKV <1ms），第一個畫面就有上次的資料
  const lastUser = useRef<string | null | undefined>(undefined);
  if (engine && ready && lastUser.current !== userId) {
    lastUser.current = userId;
    setPhotoUser(userId);
    store.silently(() => {
      store.set({ error: null, status: "idle", syncedAt: null });
      engine.setUser(userId);
    });
  }

  // 網路恢復／回到前景：送佇列＋重讀（Realtime 在背景時暫停）
  useEffect(() => {
    if (!engine) return;
    const offNet = onOnlineChange((online) => engine.setOnline(online));
    const offFg = onForegroundChange((active) => engine.setForeground(active));
    engine.setOnline(isOnline());
    engine.setForeground(isForeground());
    return () => {
      offNet();
      offFg();
    };
  }, [engine]);

  // 伺服器時鐘偏差（HTTP Date 標頭估計）→ 計時動作與 sync.clockOffsetMs
  useEffect(() => {
    if (!engine) return;
    if (serverClock.offsetMs !== null) engine.setClockOffset(serverClock.offsetMs);
    return serverClock.subscribe((ms) => engine.setClockOffset(ms));
  }, [engine]);

  useEffect(() => () => engine?.dispose(), [engine]);

  return <StoreContext.Provider value={ctx}>{children}</StoreContext.Provider>;
}

function useCtx(): Ctx {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error(tr("system.usestoreUsedataMustBeUsed"));
  return ctx;
}

const EMPTY = emptyState();
const emptyFor = new Map<string, PrototypeState>();
function emptyStateFor(uid: string | undefined | null) {
  if (!uid) return EMPTY;
  let s = emptyFor.get(uid);
  if (!s) emptyFor.set(uid, (s = emptyState(uid)));
  return s;
}

/** 全部（state 任何變動都會重繪；大列表的每一格請改用 useData(selector)） */
export function useStore(): Store {
  const { store, engine, actions, refresh } = useCtx();
  const snap = useSyncExternalStore(store.subscribe, store.get);
  const state = snap.state ?? emptyStateFor(engine?.currentUser);
  return useMemo(() => ({ state, actions, refresh, sync: snap.sync }), [state, actions, refresh, snap.sync]);
}

/**
 * 訂閱一部分資料：selector 回傳的值（Object.is）變了才重繪。
 * selector 要回傳穩定的參考（原始值、state 裡原本的物件，或 core 有 memo 的 selector）。
 */
export function useData<T>(selector: (snap: Snapshot) => T): T {
  const { store } = useCtx();
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}

/** 只拿 actions（不會因為資料變動重繪） */
export function useActions(): PrototypeActions {
  return useCtx().actions;
}

export function useRefresh(): () => Promise<void> {
  return useCtx().refresh;
}

export function useSync(): Sync {
  return useData(selectSync);
}

/** 還沒送出的工作（「我」頁「3 筆還沒送出」列：顯示、手動刪除） */
export function useOutboxJobs(): readonly StoredJob[] {
  const { engine } = useCtx();
  const sync = useSync();
  // pending／pendingIds 變了就重新拿（jobs 本身是 outbox 內部陣列）
  return useMemo(() => (engine ? [...engine.outbox.jobs] : []), [engine, sync]);
}

/** 同步錯誤（被丟掉的寫入、讀不到）：每個新錯誤呼叫一次 cb（用來顯示 Toast） */
export function useSyncError(cb: (message: string) => void) {
  const error = useData(selectError);
  const seen = useRef<number | null>(error?.id ?? null);
  const fn = useRef(cb);
  fn.current = cb;
  useEffect(() => {
    if (!error || error.id === seen.current) return;
    seen.current = error.id;
    fn.current(error.message);
  }, [error]);
}

/** 測試／除錯用：直接拿引擎（示範模式是 null） */
export function useEngine(): LiveEngine | null {
  return useCtx().engine;
}

/** 現在（伺服器時鐘）：計時經過時間用 */
export function useServerNow(): () => Date {
  const offset = useData((s) => s.sync.clockOffsetMs);
  return useMemo(() => () => new Date(Date.now() + offset), [offset]);
}

/**
 * state === null ＝第一次登入、手上沒有快照、還在讀（骨架畫面用 useData((s) => s.state === null)）。
 * 第一次打開就沒網路時 state 會是 emptyState，並且 sync.noData === true（顯示離線畫面）。
 */
export const selectState = (s: Snapshot) => s.state;
export const selectStatus = (s: Snapshot) => s.status;
export const selectSync = (s: Snapshot) => s.sync;
export const selectError = (s: Snapshot) => s.error;

/** 這筆資料（紀錄、訊息、留言…）還沒送出嗎（SyncDot） */
export function useIsPending(id: string | null | undefined): boolean {
  return useData((s) => (id ? s.sync.pendingIds.has(id) : false));
}
