/**
 * 正式模式的同步引擎（平台無關版）：和網頁 src/lib/store/live-sync.ts 同一套語意，
 * 平台能力（儲存、網路、前景、照片檔、uuid）全部由 LiveAdapters 注入。目前給 App 用
 * （mobile/src/data/store.tsx）；網頁仍用自己的 live-sync.ts（行為不變），之後可以換成這個。
 *
 * - 登入後先畫快照（同步讀），背景 loadSnapshot；登出清空；換人重讀。
 * - 一般動作：本地樂觀更新 → diffStates → 排進待送佇列（outbox-core，先存再送）依序寫回。
 * - RPC 動作：本地樂觀更新（不走差異）→ 排進佇列 → 送完重新讀取。
 * - 離線優先：連不上就留在佇列（關掉 App 也不會掉），網路恢復／回到前景／每 30 秒再送；
 *   佇列還有東西時，伺服器讀回來的資料一律不蓋掉畫面，送完才整份重讀。
 * - 永久錯誤（RLS／constraint／驗證）：丟掉那一筆 → onError → 送完後重新讀取。
 * - Realtime：記下「哪張表變了」，1.2 秒內合併成一次，只重讀那幾張表；在背景時取消訂閱
 *   （setForeground(false)），回到前景重新訂閱並整份重讀。
 *
 * 和網頁版不同的地方（App 有 start_timer_v3）：
 * - 開始／暫停／繼續都帶「按下的時間」：start_timer_v3(p_id = 本地 session id, p_started_at)、
 *   pause_timer_v2(p_at)、resume_timer_v2(p_at)。離線按、晚送也準，重送安全。
 *   時間先換成伺服器時鐘（setClockOffset，App 用 HTTP Date 標頭估計）；我的計時在本地 state 裡也存成
 *   伺服器時鐘，畫面算經過時間請用 Date.now() + clockOffsetMs。
 *   只有「開始／繼續」早於 12 小時前（伺服器會夾住）才把計時標成不準。
 * - finish_timer_v3（p_id = 本地紀錄 id）沒有時間參數：準時送的用它；晚送（> LATE_MS）、之前失敗過、
 *   或計時被標成「不準」→ cancel_timer ＋ 直接寫入手機算好的紀錄（id 已存在就略過）。
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { effectiveTimeZone } from "../dates";
import { getPlatform } from "../platform";
import type { ID, PrototypeState } from "../types";
import { buildBaseActions, checkFeedback, fail, type JoinResult, type PrototypeActions, type Result } from "./actions";
import { diffStates, type SyncOp } from "./diff";
import { fromPublicRoom, toRecord, type Row } from "./mappers";
import {
  collectPendingRefs,
  jobTargetIds,
  Outbox,
  replaceRefs,
  type KV,
  type OutboxJob,
  type OutboxStatus,
  type StoredJob,
  type Verdict,
} from "./outbox-core";
import { applyOps, callRpc, createRoomPayload, emptyState, loadSnapshot, loadTables, needsFullReload, NETWORK_MESSAGE, subscribeChanges, SyncError } from "./supabase-backend";

/* ───────── 注入介面 ───────── */

export interface SnapshotStore {
  read(userId: string): PrototypeState | null;
  write(userId: string, state: PrototypeState): void;
  /** 登出：清掉所有人的快照 */
  clear(): void;
}

/** 同步的小型設定（上次的使用者、計時不準旗標） */
export interface FlagStore {
  get(key: string): string | null;
  set(key: string, value: string | null): void;
}

export interface PhotoUploader {
  /**
   * 上傳一張離線照片（pending: 參照）。回傳 sb: 參照；找不到檔案或永久失敗回傳 null
   * （參照會被換成 null，紀錄照樣存）。連不上請 throw SyncError(kind = "network")。
   */
  upload(ref: string): Promise<string | null>;
  /** 佇列清空後清理（已上傳的對照、太舊又沒用到的檔案） */
  purge(userId: string): Promise<void>;
}

export interface LiveListeners {
  onState(state: PrototypeState | null): void;
  onStatus(status: { loading: boolean; signedIn: boolean }): void;
  onError(message: string): void;
  onSync?(status: EngineSyncStatus): void;
  /** 每次向伺服器讀取結束：ok＝讀到了（畫面已換成伺服器資料或排了下一次） */
  onReload?(ok: boolean): void;
}

export interface LiveAdapters {
  jobStore: KV<StoredJob>;
  snapshots: SnapshotStore;
  flags: FlagStore;
  photos: PhotoUploader;
  /** 前端 id（uuid） */
  newId(): string;
  /** false＝明確沒網路 */
  isOnline(): boolean;
  /** App 在前景（網頁＝分頁看得到） */
  isForeground(): boolean;
  /**
   * 拿到「沒有登入」時：回傳要繼續用的 userId（網頁離線時 token 過期的情況），null＝真的登出。
   * App 不需要（supabase-js 在 RN 離線時不會把 session 清掉）。
   */
  keepUserWhenSignedOut?(lastUserId: string): boolean;
  /** 多分頁互斥（網頁 Web Locks） */
  withLock?<T>(name: string, fn: () => Promise<T>): Promise<T>;
  /** 退避表（預設 outbox-core 的 1s／3s／8s／30s／2m） */
  backoff?(attempts: number): number;
  /** 測試用：佇列定時重試間隔（預設 30 秒） */
  retryIntervalMs?: number;
}

export interface EngineSyncStatus {
  online: boolean;
  /** 還沒送出的工作數 */
  pending: number;
  /** 正在送 */
  syncing: boolean;
  /** 上一次失敗，正在等下次重試 */
  blocked: boolean;
  /** 第一次打開就連不上、手上也沒有快照 */
  noData: boolean;
  /** 最近一次失敗的訊息（還在佇列裡的工作） */
  lastError?: string;
  /** 還沒送出的資料列 id（紀錄、訊息、留言、計時…）：SyncDot 用 */
  pendingIds: ReadonlySet<string>;
  /** 伺服器時鐘 − 裝置時鐘（毫秒；還不知道時 0）。計時經過時間＝(Date.now() + clockOffsetMs) − startTime */
  clockOffsetMs: number;
}

/* ───────── 常數與錯誤分類 ───────── */

const REALTIME_DEBOUNCE_MS = 1200;
/** 排進佇列後超過這麼久才送出：視為「離線時做的」（計時以手機為準） */
export const LATE_MS = 20_000;
/** start_timer_v3／resume_timer_v2 會把時間夾在 12 小時內：比這個更早的，結束時以手機為準 */
const START_CLAMP_MS = 12 * 3600_000 - 60_000;
const MAX_SERVER_ATTEMPTS = 6;
const MAX_AUTH_ATTEMPTS = 20;

export function errorMessage(e: unknown): string {
  if (e instanceof SyncError && e.userFacing) return e.message;
  const raw = e instanceof Error ? e.message : String(e);
  if (/fetch|network|load failed/i.test(raw)) return NETWORK_MESSAGE;
  return `資料同步失敗，已重新讀取（${raw}）`;
}

const rawLooksOffline = (e: unknown) => /fetch|network|load failed|網路好像斷了|timeout|abort/i.test(e instanceof Error ? e.message : String(e));

/** 待送佇列：這個錯誤要留著重試，還是丟掉 */
export function classifyError(e: unknown, job: Pick<StoredJob, "attempts">, online = true): Verdict {
  const kind = e instanceof SyncError ? e.kind : !online || rawLooksOffline(e) ? "network" : "permanent";
  if (kind === "network") return { verdict: "retry", uncertain: true };
  if (kind === "auth") return { verdict: job.attempts + 1 < MAX_AUTH_ATTEMPTS ? "retry" : "drop", uncertain: false };
  if (kind === "server") return { verdict: job.attempts + 1 < MAX_SERVER_ATTEMPTS ? "retry" : "drop", uncertain: true };
  return { verdict: "drop", uncertain: false };
}

/** 重送時，這些錯誤代表「上一次其實已經做了」 */
const DONE_ON_RETRY: Record<string, RegExp> = {
  start_timer_v2: /還有其他任務在計時中/,
  pause_timer: /沒有進行中的計時/,
  resume_timer: /沒有暫停中的計時/,
  pause_timer_v2: /沒有進行中的計時/,
  resume_timer_v2: /沒有暫停中的計時/,
  finish_timer_v3: /沒有進行中的計時/,
  decide_join_request: /已經處理過了/,
};

function plainMessage(e: unknown): string {
  if (e instanceof SyncError && e.userFacing) return e.message;
  return e instanceof Error ? e.message : String(e);
}

const LAST_USER_KEY = "live:last-user";
const TIMER_LATE_KEY = (userId: string) => `live:timer-late:${userId}`;
/** 快照只留最近這麼多天的動態類資料（RN-UX §5.11；紀錄、計時全部留著） */
const SNAPSHOT_DAYS = 90;

/** 寫快照前瘦身：動態／通知／聊天／回應只留最近 90 天（再各自限制筆數） */
export function slimSnapshot(s: PrototypeState, now = Date.now()): PrototypeState {
  const since = new Date(now - SNAPSHOT_DAYS * 86_400_000).toISOString();
  const recent = <T extends { createdAt: string }>(xs: T[], max: number) => xs.filter((x) => x.createdAt >= since).slice(-max);
  return {
    ...s,
    activities: recent(s.activities, 300),
    notifications: recent(s.notifications, 100),
    messages: recent(s.messages, 500),
    reactions: recent(s.reactions, 1000),
    postComments: recent(s.postComments, 1000),
    postLikes: recent(s.postLikes, 2000),
  };
}

/* ───────── 引擎 ───────── */

export class LiveEngine {
  state: PrototypeState | null = null;
  /** undefined = 還不知道登入狀態 */
  private userId: string | null | undefined = undefined;
  readonly outbox: Outbox;
  private gen = 0;
  private epoch = 0;
  private reloading = false;
  private reloadWanted = false;
  private dirty: Set<string> | "all" = "all";
  private timer: ReturnType<typeof setTimeout> | null = null;
  private timerDue = 0;
  private offlineNotified = false;
  private noData = false;
  private unsubscribe: (() => void) | null = null;
  private online: boolean;
  private foreground: boolean;
  private outboxStatus: OutboxStatus = { pending: 0, syncing: false, blocked: false };
  private sync: EngineSyncStatus;
  private snapTimer: ReturnType<typeof setTimeout> | null = null;
  private snapPending: (() => void) | null = null;
  /** reloadNow() 的等待者：下一次讀取結束時 resolve */
  private reloadWaiters: (() => void)[] = [];
  private clockOffset = 0;

  constructor(
    readonly client: SupabaseClient,
    private readonly listeners: LiveListeners,
    readonly adapters: LiveAdapters,
  ) {
    this.online = adapters.isOnline();
    this.foreground = adapters.isForeground();
    this.sync = { online: this.online, pending: 0, syncing: false, blocked: false, noData: false, pendingIds: new Set(), clockOffsetMs: 0 };
    this.outbox = new Outbox({
      store: adapters.jobStore,
      isOnline: () => this.adapters.isOnline(),
      withLock: adapters.withLock,
      backoff: adapters.backoff,
      retryIntervalMs: adapters.retryIntervalMs,
      onStatus: (s) => {
        this.outboxStatus = s;
        this.publishSync();
      },
      hooks: {
        exec: (job, save) => this.exec(job, save),
        classify: (e, job) => classifyError(e, job, this.adapters.isOnline()),
        onDropped: (e) => {
          if (this.userId) this.listeners.onError(errorMessage(e));
        },
        onDrained: ({ reload }) => {
          if (!this.userId) return;
          void this.adapters.photos.purge(this.userId).catch(() => {});
          if (reload) this.requestReload(0);
          else if (this.reloadWanted) this.schedule(0);
        },
      },
    });
  }

  get currentUser(): string | null | undefined {
    return this.userId;
  }

  getSyncStatus(): EngineSyncStatus {
    return this.sync;
  }

  private publishSync() {
    const ids = new Set<string>();
    for (const j of this.outbox.jobs) for (const id of jobTargetIds(j.job)) ids.add(id);
    const o = this.outboxStatus;
    const prev = this.sync;
    const sameIds = ids.size === prev.pendingIds.size && [...ids].every((x) => prev.pendingIds.has(x));
    if (
      sameIds &&
      prev.online === this.online &&
      prev.pending === o.pending &&
      prev.syncing === o.syncing &&
      prev.blocked === o.blocked &&
      prev.noData === this.noData &&
      prev.lastError === o.lastError &&
      prev.clockOffsetMs === this.clockOffset
    )
      return;
    this.sync = {
      online: this.online,
      pending: o.pending,
      syncing: o.syncing,
      blocked: o.blocked,
      noData: this.noData,
      lastError: o.lastError,
      pendingIds: sameIds ? prev.pendingIds : ids,
      clockOffsetMs: this.clockOffset,
    };
    this.listeners.onSync?.(this.sync);
  }

  /* ───────── 伺服器時鐘 ───────── */

  /** 伺服器 − 裝置（毫秒）。之後的計時動作用它換算；已經在跑的計時不動（存的是伺服器時間） */
  setClockOffset(ms: number) {
    const v = Math.round(ms);
    if (!Number.isFinite(v) || v === this.clockOffset) return;
    this.clockOffset = v;
    this.publishSync();
  }

  get clockOffsetMs() {
    return this.clockOffset;
  }

  /** 現在（伺服器時鐘）ISO */
  serverNowIso(): string {
    return new Date(Date.now() + this.clockOffset).toISOString();
  }

  /* ───────── 登入狀態 ───────── */

  setUser(userId: string | null) {
    if (!userId) {
      const last = this.adapters.flags.get(LAST_USER_KEY);
      if (last && this.adapters.keepUserWhenSignedOut?.(last)) {
        if (this.userId === last) return;
        userId = last;
      }
    }
    if (userId === this.userId) return;
    this.epoch++;
    this.userId = userId;
    this.stopRealtime();
    this.clearTimer();
    this.reloadWanted = false;
    this.dirty = "all";
    this.setNoData(false);
    this.outbox.stop();
    if (!userId) {
      this.cancelSnapshot();
      this.adapters.snapshots.clear();
      this.adapters.flags.set(LAST_USER_KEY, null);
      this.setState(emptyState());
      this.listeners.onStatus({ loading: false, signedIn: false });
      this.resolveWaiters();
      return;
    }
    this.adapters.flags.set(LAST_USER_KEY, userId);
    // 先用上次的快照立刻畫出畫面（秒開），背景再跟伺服器對一次
    let cached: PrototypeState | null = null;
    try {
      const c = this.adapters.snapshots.read(userId);
      cached = c && c.currentUserId === userId ? { ...emptyState(userId), ...c } : null;
    } catch {
      cached = null;
    }
    this.setState(cached);
    this.listeners.onStatus({ loading: !cached, signedIn: true });
    if (!cached && !this.adapters.isOnline()) {
      this.setState(emptyState(userId));
      this.setNoData(true);
      this.listeners.onStatus({ loading: false, signedIn: true });
    }
    this.outbox.start(userId);
    void this.doReload(true);
    if (this.foreground) this.startRealtime();
  }

  dispose() {
    this.epoch++;
    this.userId = undefined;
    this.stopRealtime();
    this.clearTimer();
    this.outbox.stop();
    this.flushSnapshot();
    this.resolveWaiters();
  }

  /** 網路狀態變了（NetInfo／online 事件） */
  setOnline(online: boolean) {
    if (online === this.online) return;
    this.online = online;
    this.publishSync();
    if (online && this.userId) {
      this.outbox.kick(true);
      this.requestReload(0);
    }
  }

  /** 前景／背景（AppState／visibilitychange）：背景時停 Realtime、寫快照；回前景重新訂閱＋重讀＋送佇列 */
  setForeground(active: boolean) {
    if (active === this.foreground) return;
    this.foreground = active;
    if (!active) {
      this.stopRealtime();
      this.flushSnapshot();
      return;
    }
    if (!this.userId) return;
    this.startRealtime();
    this.outbox.kick(true);
    this.requestReload(0);
  }

  /** 「重試」按鈕：立刻送佇列＋重讀 */
  retryNow() {
    if (!this.userId) return;
    this.outbox.kick(true);
    this.requestReload(0);
  }

  private startRealtime() {
    if (this.unsubscribe || !this.userId) return;
    this.unsubscribe = subscribeChanges(this.client, this.userId, (table) => this.requestReload(REALTIME_DEBOUNCE_MS, table === "*" ? undefined : [table]));
  }

  private stopRealtime() {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private setNoData(v: boolean) {
    this.noData = v;
    this.publishSync();
  }

  /* ───────── 快照（debounce 寫入） ───────── */

  private writeSnapshot(userId: string, snap: PrototypeState, delay = 800) {
    if (this.snapTimer) clearTimeout(this.snapTimer);
    this.snapPending = () => {
      try {
        this.adapters.snapshots.write(userId, slimSnapshot(snap));
      } catch {
        /* 空間不夠就算了 */
      }
    };
    this.snapTimer = setTimeout(() => this.flushSnapshot(), delay);
  }

  /** 還沒寫的快照馬上寫（切到背景時） */
  flushSnapshot() {
    if (this.snapTimer) clearTimeout(this.snapTimer);
    this.snapTimer = null;
    const fn = this.snapPending;
    this.snapPending = null;
    fn?.();
  }

  private cancelSnapshot() {
    if (this.snapTimer) clearTimeout(this.snapTimer);
    this.snapTimer = null;
    this.snapPending = null;
  }

  /* ───────── state ───────── */

  private setState(next: PrototypeState | null) {
    this.state = next;
    this.listeners.onState(next);
  }

  get = (): PrototypeState => this.state ?? emptyState(this.userId ?? "");

  /** 本地樂觀更新；sync = true 時把差異排進待送佇列 */
  commit(next: PrototypeState, sync: boolean) {
    const prev = this.get();
    this.gen++;
    this.setState(next);
    if (this.userId) this.writeSnapshot(this.userId, next, 1500);
    if (!sync) return;
    const ops = diffStates(prev, next);
    if (ops.length) this.enqueue({ kind: "ops", ops });
  }

  /* ───────── 待送佇列 ───────── */

  enqueue(job: OutboxJob) {
    if (!this.userId) return;
    this.outbox.enqueue(job);
  }

  /** RPC 動作：排進佇列，送完重新讀取 */
  rpc(fn: string, args?: Record<string, unknown>) {
    this.enqueue({ kind: "rpc", fn, args, reload: true });
  }

  /** 需要伺服器回答的呼叫（加入房間、申請加入）：等目前這一輪送完再直接執行，不進佇列 */
  async run<T>(job: () => Promise<T>): Promise<T> {
    await this.outbox.idle();
    return job();
  }

  private setTimerLate(userId: string, late: boolean) {
    this.adapters.flags.set(TIMER_LATE_KEY(userId), late ? "1" : null);
  }

  private isTimerLate(userId: string) {
    return this.adapters.flags.get(TIMER_LATE_KEY(userId)) === "1";
  }

  private async exec(sj: StoredJob, save: () => Promise<void>): Promise<void> {
    // 1. 離線拍的照片先上傳，所有待送工作與畫面上的 pending: 換成 sb:
    const refs = collectPendingRefs(sj.job);
    if (refs.length) {
      const map = new Map<string, string | null>();
      for (const ref of refs) {
        const sb = await this.adapters.photos.upload(ref);
        if (sb === null) this.listeners.onError("有一張離線時拍的照片傳不上去，紀錄先存成沒有照片。");
        map.set(ref, sb);
      }
      this.outbox.rewrite(map);
      this.rewriteLocalRefs(map);
      await save();
    }
    const job = sj.job;
    const late = Date.now() - sj.createdAt > LATE_MS || sj.uncertain;
    switch (job.kind) {
      case "ops":
        await applyOps(this.client, job.ops, {
          retry: sj.attempts > 0,
          from: job.progress,
          onProgress: (n) => {
            job.progress = n;
            void save();
          },
        });
        return;
      case "rpc": {
        const uid = this.userId;
        try {
          await callRpc(this.client, job.fn, job.args);
        } catch (e) {
          const done = sj.uncertain && e instanceof SyncError && (e.code === "23505" || DONE_ON_RETRY[job.fn]?.test(e.message));
          if (!done) throw e;
        }
        if (!uid) return;
        // 開始／繼續的時間由手機給；只有早於伺服器能接受的 12 小時（會被夾住）才算不準
        const clamped = (iso: unknown) => {
          const at = Date.parse(String(iso ?? ""));
          return Number.isFinite(at) && Date.now() + this.clockOffset - at > START_CLAMP_MS;
        };
        if (job.fn === "start_timer_v3") this.setTimerLate(uid, clamped(job.args?.p_started_at));
        else if (job.fn === "resume_timer_v2" && clamped(job.args?.p_at)) this.setTimerLate(uid, true);
        else if (job.fn === "start_timer_v2") this.setTimerLate(uid, late);
        else if (late && (job.fn === "pause_timer" || job.fn === "resume_timer")) this.setTimerLate(uid, true);
        else if (job.fn === "cancel_timer") this.setTimerLate(uid, false);
        return;
      }
      case "finish":
        await this.execFinish(sj, job, late, save);
        return;
    }
  }

  private async execFinish(sj: StoredJob, job: Extract<OutboxJob, { kind: "finish" }>, late: boolean, save: () => Promise<void>) {
    const uid = this.userId;
    const progress = {
      from: job.progress,
      onProgress: (n: number) => {
        job.progress = n;
        void save();
      },
    };
    if (!job.rpcDone && (late || (uid && this.isTimerLate(uid)))) {
      // 以手機上的計時為準：刪掉伺服器上的計時，直接寫入紀錄（id 已存在就略過）
      await callRpc(this.client, "cancel_timer");
      const ops: SyncOp[] = job.main ? [{ kind: "insert", table: "task_records", rows: [job.main] }, ...job.ops] : job.ops;
      await applyOps(this.client, ops, { retry: true, ...progress });
    } else {
      if (!job.rpcDone) {
        let minutes: number;
        try {
          minutes = Number(
            await callRpc<number | string>(this.client, "finish_timer_v3", {
              p_id: job.main?.id ?? null,
              p_tz: job.tz,
              p_note: job.main?.note ?? "",
              p_photo: job.main?.photo ?? null,
            }),
          );
        } catch (e) {
          if (!(sj.uncertain && e instanceof SyncError && DONE_ON_RETRY.finish_timer_v3.test(e.message))) throw e;
          minutes = job.main ? 1 : 0;
        }
        job.rpcDone = true;
        job.minutes = minutes;
        job.progress = 0;
        await save();
      }
      if ((job.minutes ?? 0) > 0 && job.ops.length) await applyOps(this.client, job.ops, { retry: sj.attempts > 0, ...progress });
    }
    if (uid) this.setTimerLate(uid, false);
  }

  /** 畫面上的 pending: 參照換成上傳後的 sb:（不算本地變更，不會產生差異） */
  private rewriteLocalRefs(map: Map<string, string | null>) {
    if (!this.state) return;
    const next = replaceRefs(this.state, map);
    if (next === this.state) return;
    this.setState(next);
    if (this.userId) this.writeSnapshot(this.userId, next);
  }

  /* ───────── 讀取 ───────── */

  /** tables 不給 = 整份重讀 */
  requestReload(delay = 0, tables?: string[]) {
    if (!this.userId) return;
    if (!tables) this.dirty = "all";
    else if (this.dirty !== "all") for (const t of tables) this.dirty.add(t);
    this.schedule(delay);
  }

  private schedule(delay: number) {
    if (!this.userId) return;
    // 已經排了更早的一次就沿用（熱鬧的房間不會永遠等不到重讀）
    const due = Date.now() + delay;
    if (this.timer && this.timerDue <= due) return;
    this.clearTimer();
    this.timerDue = due;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.doReload(false);
    }, delay);
  }

  /** 等佇列送完後立刻整份讀一次（下拉重整、加入房間後導頁） */
  async reloadNow() {
    await this.outbox.idle();
    this.dirty = "all";
    if (this.reloading) {
      // 正在讀：等這次讀完再讀一次（這次可能是讀到一半的舊資料）
      await new Promise<void>((r) => this.reloadWaiters.push(r));
    }
    await this.doReload(true);
  }

  private resolveWaiters() {
    const ws = this.reloadWaiters;
    this.reloadWaiters = [];
    for (const w of ws) w();
  }

  private async doReload(force: boolean) {
    const userId = this.userId;
    if (!userId) return;
    // 在背景時不讀，回到前景會整份重讀
    if (!force && this.state && !this.foreground) {
      this.reloadWanted = true;
      return;
    }
    // 還有沒送出的寫入：送完再讀（不然會蓋掉畫面上剛做的事）
    if (!force && (this.outbox.size > 0 || this.reloading)) {
      this.reloadWanted = true;
      return;
    }
    this.reloading = true;
    this.reloadWanted = false;
    const epoch = this.epoch;
    const gen = this.gen;
    const taken = this.dirty;
    this.dirty = new Set();
    const tables = taken === "all" ? null : taken;
    const full = force || !this.state || !tables || needsFullReload(tables);
    if (!full && tables && tables.size === 0) {
      this.reloading = false;
      this.resolveWaiters();
      return;
    }
    const putBack = () => {
      if (full || !tables) this.dirty = "all";
      else if (this.dirty !== "all") for (const t of tables) this.dirty.add(t);
    };
    try {
      const snap = full || !tables ? await loadSnapshot(this.client, userId) : await loadTables(this.client, tables);
      if (epoch !== this.epoch) return;
      await this.outbox.ready;
      if (epoch !== this.epoch) return;
      if (this.state && !this.noData && (gen !== this.gen || this.outbox.size > 0)) {
        this.reloadWanted = true;
        putBack();
      } else {
        const next = full ? (snap as PrototypeState) : { ...this.get(), ...snap };
        this.offlineNotified = false;
        this.setNoData(false);
        this.setState(next);
        this.writeSnapshot(userId, next);
      }
      this.listeners.onReload?.(true);
    } catch (e) {
      if (epoch !== this.epoch) return;
      putBack();
      this.listeners.onReload?.(false);
      const offline = !this.adapters.isOnline() || (e instanceof SyncError ? e.kind === "network" : rawLooksOffline(e));
      if (!offline) this.listeners.onError(errorMessage(e));
      else if (!this.offlineNotified && this.state && !this.noData) {
        this.offlineNotified = true;
        this.listeners.onError("連不上網路，先顯示上次的資料；你做的事會先記在手機上，連上後自動同步。");
      }
      if (!this.state) {
        this.setState(emptyState(userId));
        this.setNoData(true);
      }
    } finally {
      if (epoch === this.epoch) {
        this.reloading = false;
        this.listeners.onStatus({ loading: false, signedIn: true });
        this.resolveWaiters();
        if (this.reloadWanted && this.outbox.size === 0) this.schedule(0);
      }
    }
  }
}

/* ───────── 正式模式的 actions（和網頁 buildLiveActions 同名同簽名） ───────── */

export function buildEngineActions(engine: LiveEngine): PrototypeActions {
  let diffSync = true;
  const base = buildBaseActions(engine.get, (next) => engine.commit(next, diffSync), {
    newId: () => engine.adapters.newId(),
    inviteCode: () => "------",
    localRevisions: false,
    localAutoEnd: false,
  });
  const localOnly = <R>(fn: () => R): R => {
    diffSync = false;
    try {
      return fn();
    } finally {
      diffSync = true;
    }
  };
  const me = () => engine.get().currentUserId;
  const offline = () => !engine.adapters.isOnline();
  /**
   * 我的計時在 state 裡存的是伺服器時鐘；base actions 用裝置時間算（nowIso、sessionElapsedSeconds）。
   * 執行前先換回裝置時鐘、執行完再換成伺服器時鐘（不走差異同步：task_sessions 只走 RPC）。
   */
  const shiftMine = (delta: number) => {
    if (!delta) return;
    const s = engine.get();
    const mine = s.sessions.find((x) => x.userId === me());
    if (!mine) return;
    const sh = (iso: string | null) => (iso ? new Date(Date.parse(iso) + delta).toISOString() : iso);
    engine.commit({ ...s, sessions: s.sessions.map((x) => (x === mine ? { ...x, startTime: sh(x.startTime)!, resumedAt: sh(x.resumedAt) } : x)) }, false);
  };
  const onDeviceClock = <R>(fn: () => R): R => {
    const off = engine.clockOffsetMs;
    shiftMine(-off);
    try {
      return localOnly(fn);
    } finally {
      shiftMine(off);
    }
  };
  /** 伺服器時鐘的時間（沒給或在未來＝現在） */
  const pastServerIso = (at: string | undefined) => {
    const now = engine.serverNowIso();
    const t = at ? Date.parse(at) : NaN;
    return Number.isFinite(t) && t < Date.parse(now) ? new Date(t).toISOString() : now;
  };
  /** base actions 在 onDeviceClock 裡跑：時間要換成裝置時鐘 */
  const toDeviceIso = (serverIso: string) => new Date(Date.parse(serverIso) - engine.clockOffsetMs).toISOString();
  /** 繼續：本地夾過之後真正記下的時間（已換回伺服器時鐘；伺服器也會再夾一次） */
  const resumedAtOf = (fallback: string) => engine.get().sessions.find((x) => x.userId === me())?.resumedAt ?? fallback;
  const needLogin = fail("請先登入。");
  const guard =
    <A extends unknown[], R>(fn: (...args: A) => R) =>
    (...args: A): R | Result =>
      me() ? fn(...args) : needLogin;

  return {
    ...base,
    addRecord: guard(base.addRecord),
    addRecords: guard(base.addRecords),
    updateProfile: guard(base.updateProfile),
    updateRecord: guard(base.updateRecord),
    deleteRecord: guard(base.deleteRecord),
    toggleChecklistItem: guard(base.toggleChecklistItem),
    addChecklistItem: guard(base.addChecklistItem),
    renameChecklistItem: guard(base.renameChecklistItem),
    deleteChecklistItem: guard(base.deleteChecklistItem),
    saveJournal: guard(base.saveJournal),
    deleteJournal: guard(base.deleteJournal),
    sendReaction: guard(base.sendReaction),
    setRestToday: guard(base.setRestToday),
    addTask: guard(base.addTask),
    updateTask: guard(base.updateTask),
    deleteTask: guard(base.deleteTask),
    setPersonalGoal: guard(base.setPersonalGoal),
    updateRoomSettings: guard(base.updateRoomSettings),
    toggleDailyCheck: guard(base.toggleDailyCheck),
    toggleSimpleCheck: guard(base.toggleSimpleCheck),
    toggleLike: guard(base.toggleLike),
    react: guard(base.react),
    addComment: guard(base.addComment),
    deleteComment: guard(base.deleteComment),
    sendMessage: guard(base.sendMessage),
    deleteMessage: guard(base.deleteMessage),
    nudge: guard(base.nudge),
    markNotificationsRead: guard(base.markNotificationsRead),
    setNotifyPrefs: guard(base.setNotifyPrefs),
    setReminder: guard(base.setReminder),
    cancelJoinRequest: guard(base.cancelJoinRequest),
    addPlanItems: guard(base.addPlanItems),
    setChecklistItemDate: guard(base.setChecklistItemDate),
    archiveRoom: guard(base.archiveRoom),
    blockUser: guard(base.blockUser),
    unblockUser: guard(base.unblockUser),
    report: guard(base.report),
    async submitFeedback(input) {
      const uid = me();
      if (!uid) return needLogin;
      const bad = checkFeedback(input);
      if (bad) return fail(bad);
      if (offline()) return fail("現在沒有網路，連上之後再送一次。");
      const { appVersion, platform } = getPlatform();
      const { error } = await engine.client.from("feedback").insert({
        user_id: uid,
        kind: input.kind,
        stars: input.kind === "rating" ? input.stars : (input.stars ?? null),
        message: (input.message ?? "").trim(),
        photo: input.photo ?? null,
        app_version: appVersion,
        platform: platform(),
      });
      if (error) return fail("沒有送出去，等一下再試一次。");
      return { ok: true };
    },
    async deleteAccount() {
      const uid = me();
      if (!uid) return needLogin;
      if (offline()) return fail("刪除帳號需要網路，連上之後再試一次。");
      // 伺服器還沒有 delete_my_account 時不要先刪照片（v17 delete_account_ready）
      const ready = await engine.client.rpc("delete_account_ready");
      if (ready.error || ready.data !== true) return fail("刪除帳號暫時無法使用，請稍後再試，或寫信給我們。");
      const snap = engine.get();
      const roomIds = [...new Set(snap.members.filter((m) => m.userId === uid).map((m) => m.roomId))];
      const keep = new Set(snap.rooms.map((r) => (r.coverPhoto?.startsWith("sb:") ? r.coverPhoto.slice(3) : "")).filter(Boolean));
      await Promise.race([removeOwnPhotos(engine.client, uid, roomIds, keep), new Promise((r) => setTimeout(() => r(undefined), 8000))]).catch(() => undefined);
      const { error } = await engine.client.rpc("delete_my_account");
      if (error) return fail("刪除沒有成功，請再試一次。如果一直失敗，請寫信給我們。");
      engine.adapters.snapshots.clear();
      await engine.client.auth.signOut().catch(() => undefined);
      return { ok: true };
    },
    leaveRoom(roomId) {
      if (!me()) return needLogin;
      const timing = engine.get().sessions.some((x) => x.roomId === roomId && x.userId === me());
      const r = base.leaveRoom(roomId);
      if (r.ok && timing) engine.rpc("cancel_timer");
      else if (r.ok) engine.requestReload(0);
      return r;
    },
    deleteRoom(roomId) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.deleteRoom(roomId));
      if (r.ok) engine.enqueue({ kind: "ops", ops: [{ kind: "delete", table: "rooms", ids: [roomId] }], reload: true });
      return r;
    },
    deleteQuiz: guard(base.deleteQuiz),
    removeMember(roomId, userId, ban) {
      if (!me()) return needLogin;
      // 刪成員列走差異同步（RLS：房主可以刪非房主）；黑名單走 RPC（之後邀請碼／申請都會被擋）
      const r = base.removeMember(roomId, userId, ban);
      if (r.ok && ban) engine.rpc("ban_member", { p_room: roomId, p_user: userId });
      else if (r.ok) engine.requestReload(0);
      return r;
    },
    hideContent(kind, id, hidden) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.hideContent(kind, id, hidden));
      if (r.ok) engine.rpc("mod_hide", { p_kind: kind, p_id: id, p_hidden: hidden });
      return r;
    },

    async fetchPublicRooms() {
      if (!me()) return [];
      try {
        const rows = await callRpc<Row[]>(engine.client, "list_public_rooms");
        return (rows ?? []).map(fromPublicRoom);
      } catch {
        return [];
      }
    },
    async requestJoin(roomId, message = "") {
      if (!me()) return needLogin;
      if (offline()) return fail("現在沒有網路，連上之後再試一次。");
      try {
        await engine.run(() => callRpc(engine.client, "request_join", { p_room: roomId, p_message: message.trim().slice(0, 300) }));
        await engine.reloadNow();
        return { ok: true } as Result;
      } catch (e) {
        return fail(plainMessage(e));
      }
    },
    decideJoinRequest(requestId, approve) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.decideJoinRequest(requestId, approve));
      if (r.ok) engine.rpc("decide_join_request", { p_request: requestId, p_approve: approve });
      return r;
    },
    createQuiz(input) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.createQuiz(input));
      if (!r.ok || !r.quizId) return r;
      const s = engine.get();
      const quiz = s.quizzes.find((q) => q.id === r.quizId)!;
      const questions = s.quizQuestions.filter((q) => q.quizId === quiz.id).sort((a, b) => a.sortOrder - b.sortOrder);
      engine.rpc("create_quiz", {
        p: {
          id: quiz.id,
          roomId: quiz.roomId,
          title: quiz.title,
          description: quiz.description,
          closesOn: quiz.closesOn,
          questions: questions.map((q) => ({ id: q.id, kind: q.kind, prompt: q.prompt, options: q.options, correctIndex: q.correctIndex })),
        },
      });
      return r;
    },
    submitQuiz(quizId, answers) {
      if (!me()) return needLogin;
      const r = base.submitQuiz(quizId, answers);
      if (r.ok) engine.requestReload(0);
      return r;
    },

    startTimer(roomId, taskId, opts = {}) {
      if (!me()) return needLogin;
      const r = onDeviceClock(() => base.startTimer(roomId, taskId, opts));
      if (!r.ok) return r;
      const s = engine.get().sessions.find((x) => x.userId === me());
      if (s)
        engine.rpc("start_timer_v3", {
          p_id: s.id,
          p_task: taskId,
          p_photo: opts.photo ?? null,
          p_note: (opts.note ?? "").trim().slice(0, 80),
          p_started_at: s.startTime,
        });
      return r;
    },
    // at（選填，伺服器時鐘＝state.sessions 的時鐘）：番茄鐘在背景時到點，回前景補暫停／繼續在那一刻
    pauseTimer(at) {
      if (!me()) return needLogin;
      const serverAt = pastServerIso(at);
      const r = onDeviceClock(() => base.pauseTimer(toDeviceIso(serverAt)));
      if (r.ok) engine.rpc("pause_timer_v2", { p_at: serverAt });
      return r;
    },
    resumeTimer(at) {
      if (!me()) return needLogin;
      const serverAt = pastServerIso(at);
      const r = onDeviceClock(() => base.resumeTimer(toDeviceIso(serverAt)));
      if (r.ok) engine.rpc("resume_timer_v2", { p_at: resumedAtOf(serverAt) });
      return r;
    },
    finishTimer(opts = {}) {
      if (!me()) return needLogin;
      const prev = engine.get();
      const cur = prev.sessions.find((x) => x.userId === me());
      if (!cur) return base.finishTimer(opts);
      const r = onDeviceClock(() => base.finishTimer(opts));
      const tz = effectiveTimeZone();
      if (!r.ok || !r.recordId) {
        // 不到 1 分鐘：伺服器一樣只刪掉計時、不存紀錄
        engine.enqueue({ kind: "finish", tz, main: null, ops: [] });
        return r;
      }
      const main = engine.get().records.find((x) => x.id === r.recordId)!;
      const ops = diffStates(prev, engine.get())
        .map((op) => (op.kind === "insert" && op.table === "task_records" ? { ...op, rows: op.rows.filter((row) => row.id !== main.id) } : op))
        .filter((op) => op.kind !== "insert" || op.rows.length > 0);
      engine.enqueue({ kind: "finish", tz, main: toRecord(main), ops });
      return r;
    },
    cancelTimer() {
      if (!me()) return needLogin;
      const r = localOnly(() => base.cancelTimer());
      engine.rpc("cancel_timer");
      return r;
    },

    createRoom(input) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.createRoom(input));
      if (!r.ok || !r.roomId) return r;
      const s = engine.get();
      const room = s.rooms.find((x) => x.id === r.roomId)!;
      const tasks = s.tasks.filter((t) => t.roomId === room.id);
      const taskIds = new Set(tasks.map((t) => t.id));
      const items = s.checklistItems.filter((c) => taskIds.has(c.taskId));
      engine.rpc("create_room", { p: createRoomPayload(room, tasks, items) });
      return r;
    },
    async joinRoom(code): Promise<JoinResult> {
      if (!me()) return needLogin;
      const normalized = code.trim().toUpperCase();
      const known = engine.get().rooms.find((x) => x.inviteCode === normalized);
      if (known && engine.get().members.some((m) => m.roomId === known.id && m.userId === me())) {
        return { ok: true, roomId: known.id, roomName: known.name };
      }
      if (offline()) return fail("加入旅程需要網路，連上之後再試一次。");
      try {
        const roomId = await engine.run(() => callRpc<string>(engine.client, "join_room", { p_code: normalized }));
        await engine.reloadNow();
        const room = engine.get().rooms.find((x) => x.id === roomId);
        return { ok: true, roomId, roomName: room?.name };
      } catch (e) {
        return fail(plainMessage(e));
      }
    },
    updateMission(roomId, patch) {
      if (!me()) return needLogin;
      const r = base.updateMission(roomId, patch);
      if (r.ok) engine.requestReload(0);
      return r;
    },
    endJourney(roomId) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.endJourney(roomId));
      if (r.ok) engine.rpc("end_journey", { p_room: roomId });
      return r;
    },

    resetPrototype() {
      engine.requestReload(0);
    },
  };
}

/** 刪帳號前：刪掉自己上傳的照片檔（頭像、回饋截圖、各房間裡自己的照片） */
async function removeOwnPhotos(client: SupabaseClient, uid: ID, roomIds: ID[], keep: Set<string>) {
  const bucket = client.storage.from("photos");
  for (const folder of [`avatars/${uid}`, `feedback/${uid}`, ...roomIds.map((r) => `${r}/${uid}`)]) {
    let kept = 0;
    for (let round = 0; round < 20; round++) {
      const { data, error } = await bucket.list(folder, { limit: 100, offset: kept });
      if (error || !data?.length) break;
      const all = data.map((f) => `${folder}/${f.name}`);
      const paths = all.filter((p) => !keep.has(p));
      kept += all.length - paths.length;
      if (paths.length) {
        const { error: rmError } = await bucket.remove(paths);
        if (rmError) break;
      }
      if (data.length < 100) break;
    }
  }
}
