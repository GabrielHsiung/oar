/**
 * 正式模式的同步引擎（docs/PHASE2.md「正式模式的 store 同步策略」）：
 * - 登入後 loadSnapshot；登出清空；換人重讀。
 * - 一般動作：本地樂觀更新 → diffStates → 排進待送佇列（outbox.ts，先存進 IndexedDB）依序寫回。
 * - RPC 動作：本地樂觀更新（不走差異）→ 排進待送佇列 → 送完重新讀取。
 * - 離線優先：連不上就留在佇列（重新整理、關掉 App 也不會掉），連上／回到前景／每 30 秒再送；
 *   佇列還有東西時，伺服器讀回來的資料一律不蓋掉畫面（畫面＝我剛剛做的事），送完才整份重讀。
 * - 永久錯誤（RLS／constraint／驗證）：丟掉那一筆 → onError（SyncErrorToast）→ 送完後重新讀取。
 * - Realtime：記下「哪張表變了」，1.2 秒內的變更合併成一次，只重讀那幾張表（房間／成員／任務／申請變了才整份重讀）；
 *   佇列沒清空前延後。斷線重連、回到前景、RPC 寫完、出錯後一律整份重讀。
 *
 * RPC 重送時的冪等性（之前那次「送出去但沒收到回應」，伺服器可能已經做了）：
 * - start_timer_v2：「還有其他任務在計時中」→ 當作成功（就是上一次開的）。
 * - pause_timer／resume_timer：「沒有進行中／暫停中的計時」→ 當作成功。
 * - cancel_timer：本來就冪等（delete）。
 * - finish_timer_v3（p_id）：只要是離線時排的（晚送 > 20 秒）、之前失敗過、或同一段計時的開始／暫停是晚送的，
 *   伺服器的計時就不準（start_timer_v2 用伺服器的 now()），改成 cancel_timer ＋ 直接寫入手機算好的紀錄
 *   （insert … on conflict (id) do nothing：之前其實寫進去了也不會重複）。準時送的才用 finish_timer_v3。
 * - create_room（p.id）、create_quiz（p.id）：重送遇到 23505（id 已存在）→ 當作成功。
 * - decide_join_request：「這個申請已經處理過了」→ 當作成功。
 * - end_journey：重送最多多一筆「旅程結束」動態，可以接受。
 * - request_join／join_room：需要伺服器的回答（導頁、錯誤訊息），不進佇列；離線時直接顯示錯誤。
 * - 差異 insert 重送時一律「id 已存在就略過」；update／delete 本來就冪等；做到第幾步會存起來，重送從那裡接著做。
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { effectiveTimeZone } from "../dates";
import type { PrototypeState } from "../types";
import { APP_VERSION, appPlatform, buildBaseActions, checkFeedback, fail, type JoinResult, type PrototypeActions, type Result } from "./actions";
import { diffStates, type SyncOp } from "./diff";
import { fromPublicRoom, toRecord, type Row } from "./mappers";
import {
  collectPendingRefs,
  defaultJobStore,
  isOffline,
  Outbox,
  purgePendingPhotos,
  replaceRefs,
  setRetryHandler,
  setSyncStatus,
  uploadPendingPhoto,
  type KV,
  type OutboxJob,
  type StoredJob,
  type UploadResult,
  type Verdict,
} from "./outbox";
import { applyOps, callRpc, createRoomPayload, emptyState, loadSnapshot, loadTables, needsFullReload, NETWORK_MESSAGE, subscribeChanges, SyncError } from "./supabase-backend";

export interface LiveListeners {
  onState(state: PrototypeState | null): void;
  onStatus(status: { loading: boolean; signedIn: boolean }): void;
  onError(message: string): void;
}

const REALTIME_DEBOUNCE_MS = 1200;
/** 排進佇列後超過這麼久才送出：視為「離線時做的」（計時以手機為準） */
export const LATE_MS = 20_000;
/** 伺服器 5xx／token 問題最多重試幾次就放棄（網路斷線則無限等） */
const MAX_SERVER_ATTEMPTS = 6;
const MAX_AUTH_ATTEMPTS = 20;

export function errorMessage(e: unknown): string {
  if (e instanceof SyncError && e.userFacing) return e.message;
  const raw = e instanceof Error ? e.message : String(e);
  if (/fetch|network|load failed/i.test(raw)) return NETWORK_MESSAGE;
  return `資料同步失敗，已重新讀取（${raw}）`;
}

function isOfflineError(e: unknown): boolean {
  if (isOffline()) return true;
  if (e instanceof SyncError) return e.kind === "network";
  const raw = e instanceof Error ? e.message : String(e);
  return /fetch|network|load failed|網路好像斷了/i.test(raw);
}

/** 待送佇列：這個錯誤要留著重試，還是丟掉 */
export function classifyError(e: unknown, job: Pick<StoredJob, "attempts">): Verdict {
  const kind = e instanceof SyncError ? e.kind : isOfflineError(e) ? "network" : "permanent";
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
  finish_timer_v3: /沒有進行中的計時/,
  decide_join_request: /已經處理過了/,
};

/** RPC 錯誤直接給使用者看（join 頁面 inline 顯示用） */
function plainMessage(e: unknown): string {
  if (e instanceof SyncError && e.userFacing) return e.message;
  return e instanceof Error ? e.message : String(e);
}

const hasAuthCookie = () => typeof document !== "undefined" && /(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie ?? "");

export interface LiveSyncOptions {
  /** 測試用：換掉 IndexedDB */
  jobStore?: KV<StoredJob>;
}

export class LiveSync {
  state: PrototypeState | null = null;
  /** undefined = 還不知道登入狀態 */
  private userId: string | null | undefined = undefined;
  readonly outbox: Outbox;
  /** 每次本地 commit +1：讀取期間有本地變更就丟掉這次結果 */
  private gen = 0;
  /** 每次換使用者 +1：舊使用者的非同步結果一律忽略 */
  private epoch = 0;
  private reloading = false;
  private reloadWanted = false;
  /** 下次重讀要讀哪些表；"all" = 整份。Realtime 只標記變動的表，不用每次都讀 22 張表 */
  private dirty: Set<string> | "all" = "all";
  private timer: ReturnType<typeof setTimeout> | null = null;
  private timerDue = 0;
  private offlineNotified = false;
  /** 第一次就讀不到、手上也沒有快照（給 OfflineBadge 顯示離線畫面） */
  private noData = false;
  private unsubscribe: (() => void) | null = null;
  private detachPage: (() => void) | null = null;

  constructor(
    readonly client: SupabaseClient,
    private readonly listeners: LiveListeners,
    opts: LiveSyncOptions = {},
  ) {
    this.outbox = new Outbox(opts.jobStore ?? defaultJobStore(), {
      exec: (job, save) => this.exec(job, save),
      classify: classifyError,
      onDropped: (e) => {
        if (this.userId) this.listeners.onError(errorMessage(e));
      },
      onDrained: ({ reload }) => {
        if (!this.userId) return;
        void purgePendingPhotos(this.userId);
        if (reload) this.requestReload(0);
        else if (this.reloadWanted) this.schedule(0);
      },
    });
  }

  /* ───────── 登入狀態 ───────── */

  setUser(userId: string | null) {
    if (!userId) {
      // 離線時 token 過期：supabase 換不到新 token 會回報「沒有登入」，但 session 還在（連上就會換新）。
      // 這時不要清掉畫面和快照，繼續用上次的人離線操作；真的登出會清掉 cookie。
      const last = readLastUser();
      if (isOffline() && hasAuthCookie() && last) {
        if (this.userId === last) return;
        userId = last;
      }
    }
    if (userId === this.userId) return; // TOKEN_REFRESHED 等同一個人的事件
    this.epoch++;
    this.userId = userId;
    this.stopRealtime();
    this.clearTimer();
    this.reloadWanted = false;
    this.dirty = "all";
    this.setNoData(false);
    this.outbox.stop();
    if (!userId) {
      clearCachedSnapshots();
      setRetryHandler(null);
      this.detachPage?.();
      this.detachPage = null;
      this.setState(emptyState());
      this.listeners.onStatus({ loading: false, signedIn: false });
      return;
    }
    rememberUser(userId);
    // 先用上次的快照立刻畫出畫面（像一般 App 一樣秒開），背景再跟伺服器對一次
    const cached = readCachedSnapshot(userId);
    this.setState(cached);
    this.listeners.onStatus({ loading: !cached, signedIn: true });
    // 沒有快照又明確沒網路：不用等讀取失敗（會重試好幾秒），直接顯示離線畫面
    if (!cached && isOffline()) {
      this.setState(emptyState(userId));
      this.setNoData(true);
      this.listeners.onStatus({ loading: false, signedIn: true });
    }
    // 上次沒送完的工作（IndexedDB）接著送
    this.outbox.start(userId);
    void this.doReload(true);
    this.unsubscribe = subscribeChanges(this.client, userId, (table) => this.requestReload(REALTIME_DEBOUNCE_MS, table === "*" ? undefined : [table]));
    setRetryHandler(() => {
      this.outbox.kick(true);
      this.requestReload(0);
    });
    this.attachPage();
  }

  dispose() {
    this.epoch++;
    this.userId = undefined;
    this.stopRealtime();
    this.clearTimer();
    this.outbox.stop();
    this.detachPage?.();
    this.detachPage = null;
    flushCachedSnapshot();
  }

  /** 切到背景／關掉分頁時，把還沒寫的快照馬上寫進去（下次離線打開才看得到剛剛做的事） */
  private attachPage() {
    if (this.detachPage || typeof window === "undefined") return;
    const onHide = () => {
      if (document.visibilityState === "hidden") flushCachedSnapshot();
    };
    window.addEventListener("pagehide", flushCachedSnapshot);
    document.addEventListener("visibilitychange", onHide);
    this.detachPage = () => {
      window.removeEventListener("pagehide", flushCachedSnapshot);
      document.removeEventListener("visibilitychange", onHide);
    };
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
    setSyncStatus({ noData: v });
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
    // 離線時重新整理也要看得到剛剛做的事：本地狀態也寫進快照
    if (this.userId) writeCachedSnapshot(this.userId, next, 1500);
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

  /**
   * 需要伺服器回答的呼叫（加入房間、申請加入）：等目前這一輪送完再直接執行，不進佇列。
   * 離線時會直接失敗（呼叫端顯示錯誤）。
   */
  async run<T>(job: () => Promise<T>): Promise<T> {
    await this.outbox.idle();
    return job();
  }

  /** 執行一筆待送工作（outbox 呼叫） */
  private async exec(sj: StoredJob, save: () => Promise<void>): Promise<void> {
    // 1. 離線拍的照片先上傳，所有待送工作與畫面上的 pending: 換成 sb:
    const refs = collectPendingRefs(sj.job);
    if (refs.length) {
      const map = new Map<string, string | null>();
      for (const ref of refs) map.set(ref, await uploadPendingPhoto(ref, this.upload));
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
        // 計時是晚送的：伺服器上的開始／暫停時間不準，結束時改用手機算的
        if (uid && job.fn === "start_timer_v2") setTimerLate(uid, late);
        else if (uid && late && (job.fn === "pause_timer" || job.fn === "resume_timer")) setTimerLate(uid, true);
        else if (uid && job.fn === "cancel_timer") setTimerLate(uid, false);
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
    if (!job.rpcDone && (late || (uid && isTimerLate(uid)))) {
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
    if (uid) setTimerLate(uid, false);
  }

  /** 上傳一張離線照片（Storage） */
  private upload = async (path: string, blob: Blob): Promise<UploadResult> => {
    let error: { name?: string; message: string; status?: number; statusCode?: string } | null = null;
    try {
      ({ error } = await this.client.storage.from("photos").upload(path, blob, { contentType: "image/jpeg", upsert: false }));
    } catch (e) {
      throw new SyncError(NETWORK_MESSAGE, true, "network", String(e));
    }
    if (!error) return "ok";
    if (String(error.statusCode) === "409" || error.status === 409 || /already exists|duplicate/i.test(error.message)) return "exists";
    if (error.name === "StorageUnknownError" || /fetch|network|load failed/i.test(error.message)) throw new SyncError(NETWORK_MESSAGE, true, "network");
    if ((error.status ?? 0) >= 500 || error.status === 429) throw new SyncError(error.message, false, "server");
    this.listeners.onError("有一張離線時拍的照片傳不上去，紀錄先存成沒有照片。");
    return "fail";
  };

  /** 畫面上的 pending: 參照換成上傳後的 sb:（不算本地變更，不會產生差異） */
  private rewriteLocalRefs(map: Map<string, string | null>) {
    if (!this.state) return;
    const next = replaceRefs(this.state, map);
    if (next === this.state) return;
    this.setState(next);
    if (this.userId) writeCachedSnapshot(this.userId, next);
  }

  /* ───────── 讀取 ───────── */

  /** tables 不給 = 整份重讀（RPC 寫完、回到前景、出錯後） */
  requestReload(delay = 0, tables?: string[]) {
    if (!this.userId) return;
    if (!tables) this.dirty = "all";
    else if (this.dirty !== "all") for (const t of tables) this.dirty.add(t);
    this.schedule(delay);
  }

  /** 排一次重讀，讀的範圍照目前累積的 dirty */
  private schedule(delay: number) {
    if (!this.userId) return;
    // 已經排了更早的一次就沿用：不能每來一個 Realtime 事件就把計時器往後推，
    // 不然大家一直在打卡的熱鬧房間會永遠等不到重讀
    const due = Date.now() + delay;
    if (this.timer && this.timerDue <= due) return;
    this.clearTimer();
    this.timerDue = due;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.doReload(false);
    }, delay);
  }

  /** 等佇列送完後立刻讀一次（joinRoom 用：導頁前要先拿到房間資料） */
  async reloadNow() {
    await this.outbox.idle();
    this.dirty = "all";
    await this.doReload(true);
  }

  private async doReload(force: boolean) {
    const userId = this.userId;
    if (!userId) return;
    // 在背景（切到別的 App）時不讀，回到前景會自動重新讀取
    if (!force && this.state && typeof document !== "undefined" && document.visibilityState === "hidden") {
      this.reloadWanted = true;
      return;
    }
    // 還有沒送出的寫入：伺服器的資料少了它們，讀回來會蓋掉畫面上剛做的事 → 送完再讀
    if (!force && (this.outbox.size > 0 || this.reloading)) {
      this.reloadWanted = true;
      return;
    }
    this.reloading = true;
    this.reloadWanted = false;
    const epoch = this.epoch;
    const gen = this.gen;
    // 這次要讀的表：先拿走，失敗或作廢再放回去
    const taken = this.dirty;
    this.dirty = new Set();
    const tables = taken === "all" ? null : taken;
    const full = force || !this.state || !tables || needsFullReload(tables);
    if (!full && tables && tables.size === 0) {
      this.reloading = false;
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
      // 讀取期間有新的本地變更，或還有沒送出的寫入：這份資料少了它們，等佇列清空後再讀
      // （手上沒有任何資料時例外：先顯示伺服器的，總比空白好）
      if (this.state && !this.noData && (gen !== this.gen || this.outbox.size > 0)) {
        this.reloadWanted = true;
        putBack();
      } else {
        const next = full ? (snap as PrototypeState) : { ...this.get(), ...snap };
        this.offlineNotified = false;
        this.setNoData(false);
        this.setState(next);
        writeCachedSnapshot(userId, next);
      }
    } catch (e) {
      if (epoch !== this.epoch) return;
      putBack();
      // 讀不到：沒網路時只提醒一次（不要每次回到前景都跳），畫面先用手上的資料
      const offline = isOfflineError(e);
      if (!offline) this.listeners.onError(errorMessage(e));
      else if (!this.offlineNotified && this.state && !this.noData) {
        this.offlineNotified = true;
        this.listeners.onError("連不上網路，先顯示上次的資料；你做的事會先記在手機上，連上後自動同步。");
      }
      // 第一次就讀不到：給空資料讓頁面不壞，並顯示離線畫面（不是「找個夥伴一起出發吧」）
      if (!this.state) {
        this.setState(emptyState(userId));
        this.setNoData(true);
      }
    } finally {
      if (epoch === this.epoch) {
        this.reloading = false;
        this.listeners.onStatus({ loading: false, signedIn: true });
        if (this.reloadWanted && this.outbox.size === 0) this.schedule(0);
      }
    }
  }
}

/* ───────── 正式模式的 actions ───────── */

export function buildLiveActions(engine: LiveSync): PrototypeActions {
  let diffSync = true;
  const base = buildBaseActions(engine.get, (next) => engine.commit(next, diffSync), {
    newId: () => crypto.randomUUID(),
    inviteCode: () => "------",
    localRevisions: false,
    localAutoEnd: false,
  });
  /** RPC 動作：本地樂觀更新但不走差異同步 */
  const localOnly = <R>(fn: () => R): R => {
    diffSync = false;
    try {
      return fn();
    } finally {
      diffSync = true;
    }
  };
  const me = () => engine.get().currentUserId;
  const needLogin = fail("請先登入。");
  /** 沒登入時一律擋下（middleware 會導去 /login，這裡只是保險） */
  const guard =
    <A extends unknown[], R>(fn: (...args: A) => R) =>
    (...args: A): R | Result =>
      me() ? fn(...args) : needLogin;

  return {
    ...base,
    addRecord: guard(base.addRecord),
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
    toggleDailyCheck: guard(base.toggleDailyCheck),
    toggleSimpleCheck: guard(base.toggleSimpleCheck),
    toggleLike: guard(base.toggleLike),
    react: guard(base.react),
    addComment: guard(base.addComment),
    deleteComment: guard(base.deleteComment),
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
      if (isOffline()) return fail("現在沒有網路，連上之後再送一次。");
      const { error } = await engine.client.from("feedback").insert({
        user_id: uid,
        kind: input.kind,
        stars: input.kind === "rating" ? input.stars : (input.stars ?? null),
        message: (input.message ?? "").trim(),
        photo: input.photo ?? null,
        app_version: APP_VERSION,
        platform: appPlatform(),
      });
      if (error) return fail("沒有送出去，等一下再試一次。");
      return { ok: true };
    },
    async deleteAccount() {
      const uid = me();
      if (!uid) return needLogin;
      if (isOffline()) return fail("刪除帳號需要網路，連上之後再試一次。");
      // 伺服器還沒有 delete_my_account 時不要先刪照片（v17 delete_account_ready）
      const ready = await engine.client.rpc("delete_account_ready");
      if (ready.error || ready.data !== true) return fail("刪除帳號暫時無法使用，請稍後再試，或寫信給我們。");
      // 先刪自己的照片檔（storage 不能用 SQL 刪）；盡力就好，最多等 8 秒
      const snap = engine.get();
      const roomIds = [...new Set(snap.members.filter((m) => m.userId === uid).map((m) => m.roomId))];
      // 房間封面留著（房間會交給下一位房主）
      const keep = new Set(snap.rooms.map((r) => r.coverPhoto?.startsWith("sb:") ? r.coverPhoto.slice(3) : "").filter(Boolean));
      await Promise.race([removeOwnPhotos(engine.client, uid, roomIds, keep), new Promise((r) => setTimeout(r, 8000))]).catch(() => undefined);
      const { error } = await engine.client.rpc("delete_my_account");
      if (error) return fail("刪除沒有成功，請再試一次。如果一直失敗，請寫信給我們。");
      clearCachedSnapshots();
      await engine.client.auth.signOut().catch(() => undefined);
      return { ok: true };
    },
    leaveRoom(roomId) {
      if (!me()) return needLogin;
      // 在這個房間計時中就退出：伺服器上的計時也要取消，不然之後任何任務都會卡在「還有其他任務在計時中」
      const timing = engine.get().sessions.some((x) => x.roomId === roomId && x.userId === me());
      const r = base.leaveRoom(roomId);
      if (r.ok && timing) engine.rpc("cancel_timer");
      else if (r.ok) engine.requestReload(0);
      return r;
    },
    deleteRoom(roomId) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.deleteRoom(roomId));
      if (r.ok)
        engine.enqueue({ kind: "ops", ops: [{ kind: "delete", table: "rooms", ids: [roomId] }], reload: true });
      return r;
    },
    deleteQuiz: guard(base.deleteQuiz),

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
      // 交出後重新讀取：作答後才看得到正確答案（quiz_keys 的 RLS）
      if (r.ok) engine.requestReload(0);
      return r;
    },

    startTimer(roomId, taskId, opts = {}) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.startTimer(roomId, taskId, opts));
      if (r.ok) engine.rpc("start_timer_v2", { p_task: taskId, p_photo: opts.photo ?? null, p_note: (opts.note ?? "").trim().slice(0, 80) });
      return r;
    },
    pauseTimer() {
      if (!me()) return needLogin;
      const r = localOnly(() => base.pauseTimer());
      if (r.ok) engine.rpc("pause_timer");
      return r;
    },
    resumeTimer() {
      if (!me()) return needLogin;
      const r = localOnly(() => base.resumeTimer());
      if (r.ok) engine.rpc("resume_timer");
      return r;
    },
    finishTimer(opts = {}) {
      if (!me()) return needLogin;
      const prev = engine.get();
      const cur = prev.sessions.find((x) => x.userId === me());
      if (!cur) return base.finishTimer(opts);
      const r = localOnly(() => base.finishTimer(opts));
      const tz = effectiveTimeZone();
      if (!r.ok || !r.recordId) {
        // 不到 1 分鐘：伺服器一樣只刪掉計時、不存紀錄
        engine.enqueue({ kind: "finish", tz, main: null, ops: [] });
        return r;
      }
      const main = engine.get().records.find((x) => x.id === r.recordId)!;
      // 主紀錄由 RPC 寫（順便刪掉計時）；其他（同時算進的任務、私人心得、動態、里程碑）走差異同步。
      // 離線時排的：送出時改成 cancel_timer＋直接寫入這筆主紀錄（見檔頭說明）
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
      try {
        const roomId = await engine.run(() => callRpc<string>(engine.client, "join_room", { p_code: normalized }));
        // 導頁前先把新房間讀進來
        await engine.reloadNow();
        const room = engine.get().rooms.find((x) => x.id === roomId);
        return { ok: true, roomId, roomName: room?.name };
      } catch (e) {
        return fail(plainMessage(e));
      }
    },
    updateMission(roomId, patch) {
      if (!me()) return needLogin;
      // rooms 直接 update（差異同步）＋ mission_updated 動態；修改紀錄由 trigger 寫，寫完重新讀取就會出現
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
      // 正式模式沒有示範資料可重設：改成重新讀取
      engine.requestReload(0);
    },
  };
}

/** 刪帳號前：刪掉自己上傳的照片檔（頭像、回饋截圖、各房間裡自己的照片） */
async function removeOwnPhotos(client: SupabaseClient, uid: string, roomIds: string[], keep: Set<string>) {
  const bucket = client.storage.from("photos");
  for (const folder of [`avatars/${uid}`, `feedback/${uid}`, ...roomIds.map((r) => `${r}/${uid}`)]) {
    // 刪掉的不會再列出來；留著的（封面）用 offset 跳過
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

/* ───────── 快照快取：開 App 先顯示上次的資料，不用等網路 ───────── */

const CACHE_KEY = (userId: string) => `oar:snapshot:v1:${userId}`;
const LAST_USER_KEY = "oar:last-user";
const TIMER_LATE_KEY = (userId: string) => `oar:timer-late:${userId}`;

function ls(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function readCachedSnapshot(userId: string): PrototypeState | null {
  try {
    const raw = ls()?.getItem(CACHE_KEY(userId));
    if (!raw) return null;
    const snap = JSON.parse(raw) as PrototypeState;
    return snap && snap.currentUserId === userId ? { ...emptyState(userId), ...snap } : null;
  } catch {
    return null;
  }
}

let cacheTimer: ReturnType<typeof setTimeout> | null = null;
let cachePending: (() => void) | null = null;

function writeCachedSnapshot(userId: string, snap: PrototypeState, delay = 800) {
  if (cacheTimer) clearTimeout(cacheTimer);
  cachePending = () => {
    try {
      // 只留最近的通知／動態，避免太大
      // 計時也要留著：最常見的情境就是「出發後關掉 App、到了再打開按抵達」，
      // 秒開時快門要馬上是「抵達」，不能先閃成「出發」（那時按下去會變成重複開始計時）
      const slim: PrototypeState = {
        ...snap,
        activities: snap.activities.slice(-300),
        notifications: snap.notifications.slice(-100),
        messages: snap.messages.slice(-500),
      };
      const raw = JSON.stringify(slim);
      if (raw.length < 3_500_000) ls()?.setItem(CACHE_KEY(userId), raw);
    } catch {
      /* 空間不夠就算了 */
    }
  };
  cacheTimer = setTimeout(flushCachedSnapshot, delay);
}

/** 還沒寫的快照馬上寫（切到背景、關分頁時） */
function flushCachedSnapshot() {
  if (cacheTimer) clearTimeout(cacheTimer);
  cacheTimer = null;
  const fn = cachePending;
  cachePending = null;
  fn?.();
}

function rememberUser(userId: string) {
  try {
    ls()?.setItem(LAST_USER_KEY, userId);
  } catch {
    /* ignore */
  }
}

function readLastUser(): string | null {
  return ls()?.getItem(LAST_USER_KEY) ?? null;
}

/** 計時的開始／暫停是晚送的（伺服器時間不準）：結束時改用手機算的分鐘數 */
function setTimerLate(userId: string, late: boolean) {
  try {
    if (late) ls()?.setItem(TIMER_LATE_KEY(userId), "1");
    else ls()?.removeItem(TIMER_LATE_KEY(userId));
  } catch {
    /* ignore */
  }
}

function isTimerLate(userId: string): boolean {
  return ls()?.getItem(TIMER_LATE_KEY(userId)) === "1";
}

/** 登出時清掉快取（待送佇列留在 IndexedDB：同一個人登入回來會接著送，換別人登入時才丟掉） */
export function clearCachedSnapshots() {
  if (cacheTimer) clearTimeout(cacheTimer);
  cacheTimer = null;
  cachePending = null;
  try {
    const store = ls();
    if (!store) return;
    for (const k of Object.keys(store)) if (k.startsWith("oar:snapshot:") || k === LAST_USER_KEY) store.removeItem(k);
  } catch {
    /* ignore */
  }
}
