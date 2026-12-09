/**
 * 正式模式的同步引擎（docs/PHASE2.md「正式模式的 store 同步策略」）：
 * - 登入後 loadSnapshot；登出清空；換人重讀。
 * - 一般動作：本地樂觀更新 → diffStates → 排隊依序寫回。
 * - RPC 動作：本地樂觀更新（不走差異）→ 排隊呼叫 RPC → 重新讀取。
 * - 失敗：onError（store 轉成 syncError 給 SyncErrorToast 顯示）→ 重新讀取。
 * - Realtime 變更防抖 600ms 重新讀取；寫入進行中時延到佇列清空後再讀，避免蓋掉樂觀狀態。
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PrototypeState } from "../types";
import { buildBaseActions, fail, type JoinResult, type PrototypeActions, type Result } from "./actions";
import { diffStates } from "./diff";
import { fromPublicRoom, type Row } from "./mappers";
import { applyOps, callRpc, createRoomPayload, emptyState, loadSnapshot, subscribeChanges, SyncError } from "./supabase-backend";

export interface LiveListeners {
  onState(state: PrototypeState | null): void;
  onStatus(status: { loading: boolean; signedIn: boolean }): void;
  onError(message: string): void;
}

const REALTIME_DEBOUNCE_MS = 1200;

export function errorMessage(e: unknown): string {
  if (e instanceof SyncError && e.userFacing) return e.message;
  const raw = e instanceof Error ? e.message : String(e);
  return `資料同步失敗，已重新讀取（${raw}）`;
}

/** RPC 的錯誤直接給使用者看（join 頁面 inline 顯示用） */
function plainMessage(e: unknown): string {
  if (e instanceof SyncError && e.userFacing) return e.message;
  return e instanceof Error ? e.message : String(e);
}

export class LiveSync {
  state: PrototypeState | null = null;
  /** undefined = 還不知道登入狀態 */
  private userId: string | null | undefined = undefined;
  private queue: Promise<void> = Promise.resolve();
  private pending = 0;
  /** 每次本地 commit +1：讀取期間有本地變更就丟掉這次結果 */
  private gen = 0;
  /** 每次換使用者 +1：舊使用者的非同步結果一律忽略 */
  private epoch = 0;
  private reloading = false;
  private reloadWanted = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private unsubscribe: (() => void) | null = null;

  constructor(
    readonly client: SupabaseClient,
    private readonly listeners: LiveListeners,
  ) {}

  /* ───────── 登入狀態 ───────── */

  setUser(userId: string | null) {
    if (userId === this.userId) return; // TOKEN_REFRESHED 等同一個人的事件
    this.epoch++;
    this.userId = userId;
    this.stopRealtime();
    this.clearTimer();
    this.reloadWanted = false;
    if (!userId) {
      clearCachedSnapshots();
      this.setState(emptyState());
      this.listeners.onStatus({ loading: false, signedIn: false });
      return;
    }
    // 先用上次的快照立刻畫出畫面（像一般 App 一樣秒開），背景再跟伺服器對一次
    const cached = readCachedSnapshot(userId);
    this.setState(cached);
    this.listeners.onStatus({ loading: !cached, signedIn: true });
    void this.doReload(true);
    this.unsubscribe = subscribeChanges(this.client, userId, () => this.requestReload(REALTIME_DEBOUNCE_MS));
  }

  dispose() {
    this.epoch++;
    this.userId = undefined;
    this.stopRealtime();
    this.clearTimer();
  }

  private stopRealtime() {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /* ───────── state ───────── */

  private setState(next: PrototypeState | null) {
    this.state = next;
    this.listeners.onState(next);
  }

  get = (): PrototypeState => this.state ?? emptyState(this.userId ?? "");

  /** 本地樂觀更新；sync = true 時把差異排進寫入佇列 */
  commit(next: PrototypeState, sync: boolean) {
    const prev = this.get();
    this.gen++;
    this.setState(next);
    if (!sync) return;
    const ops = diffStates(prev, next);
    if (ops.length) this.write(() => applyOps(this.client, ops));
  }

  /* ───────── 佇列 ───────── */

  /** 依序執行；回傳的 promise 帶出 job 的結果或錯誤 */
  run<T>(job: () => Promise<T>): Promise<T> {
    this.pending++;
    const p = this.queue.then(job);
    this.queue = p.then(
      () => this.settle(),
      () => this.settle(),
    );
    return p;
  }

  private settle() {
    this.pending--;
    if (this.pending === 0 && this.reloadWanted) this.requestReload(0);
  }

  /** 排隊寫入；失敗 → onError ＋ 重新讀取。reloadAfter：成功後也重新讀取（RPC 用） */
  write(job: () => Promise<unknown>, reloadAfter = false) {
    const epoch = this.epoch;
    this.run(job).then(
      () => {
        if (reloadAfter && epoch === this.epoch) this.requestReload(0);
      },
      (e: unknown) => {
        if (epoch !== this.epoch) return;
        this.listeners.onError(errorMessage(e));
        this.requestReload(0);
      },
    );
  }

  rpc(fn: string, args?: Record<string, unknown>) {
    this.write(() => callRpc(this.client, fn, args), true);
  }

  /* ───────── 讀取 ───────── */

  requestReload(delay = 0) {
    if (!this.userId) return;
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.doReload(false);
    }, delay);
  }

  /** 等佇列清空後立刻讀一次（joinRoom 用：導頁前要先拿到房間資料） */
  async reloadNow() {
    await this.queue;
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
    if (!force && (this.pending > 0 || this.reloading)) {
      this.reloadWanted = true;
      return;
    }
    this.reloading = true;
    this.reloadWanted = false;
    const epoch = this.epoch;
    const gen = this.gen;
    try {
      const snap = await loadSnapshot(this.client, userId);
      if (epoch !== this.epoch) return;
      // 讀取期間有新的本地變更或寫入：這份快照可能少了它們，等佇列清空後再讀
      if (this.state && (gen !== this.gen || this.pending > 0)) this.reloadWanted = true;
      else {
        this.setState(snap);
        writeCachedSnapshot(userId, snap);
      }
    } catch (e) {
      if (epoch !== this.epoch) return;
      this.listeners.onError(errorMessage(e));
      // 第一次就讀不到：給空資料讓頁面不壞（回到前景時會再試）
      if (!this.state) this.setState(emptyState(userId));
    } finally {
      if (epoch === this.epoch) {
        this.reloading = false;
        this.listeners.onStatus({ loading: false, signedIn: true });
        if (this.reloadWanted && this.pending === 0) this.requestReload(0);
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
    leaveRoom(roomId) {
      if (!me()) return needLogin;
      const r = base.leaveRoom(roomId);
      if (r.ok) engine.write(async () => {}, true);
      return r;
    },
    deleteRoom(roomId) {
      if (!me()) return needLogin;
      const r = localOnly(() => base.deleteRoom(roomId));
      if (r.ok)
        engine.write(async () => {
          const { error } = await engine.client.from("rooms").delete().eq("id", roomId);
          if (error) throw error;
        }, true);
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
      if (r.ok) engine.write(async () => {}, true);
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
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!r.ok || !r.recordId) {
        // 不到 1 分鐘：伺服器一樣只刪掉計時、不存紀錄
        engine.rpc("finish_timer_v3", { p_id: null, p_tz: tz });
        return r;
      }
      const main = engine.get().records.find((x) => x.id === r.recordId)!;
      // 主紀錄由 RPC 寫（順便刪掉計時）；其他（同時算進的任務、私人心得、動態、里程碑）走差異同步
      const ops = diffStates(prev, engine.get())
        .map((op) => (op.kind === "insert" && op.table === "task_records" ? { ...op, rows: op.rows.filter((row) => row.id !== main.id) } : op))
        .filter((op) => op.kind !== "insert" || op.rows.length > 0);
      engine.write(async () => {
        const minutes = await callRpc<number | string>(engine.client, "finish_timer_v3", {
          p_id: main.id,
          p_tz: tz,
          p_note: main.note,
          p_photo: main.photo,
        });
        if (Number(minutes) > 0 && ops.length) await applyOps(engine.client, ops);
      }, true);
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
      if (r.ok) engine.write(async () => {}, true);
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

/* ───────── 快照快取：開 App 先顯示上次的資料，不用等網路 ───────── */

const CACHE_KEY = (userId: string) => `oar:snapshot:v1:${userId}`;

function readCachedSnapshot(userId: string): PrototypeState | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY(userId));
    if (!raw) return null;
    const snap = JSON.parse(raw) as PrototypeState;
    return snap && snap.currentUserId === userId ? { ...emptyState(userId), ...snap } : null;
  } catch {
    return null;
  }
}

let cacheTimer: ReturnType<typeof setTimeout> | null = null;
function writeCachedSnapshot(userId: string, snap: PrototypeState) {
  if (cacheTimer) clearTimeout(cacheTimer);
  cacheTimer = setTimeout(() => {
    try {
      // 只留最近的通知／動態，避免太大
      const slim: PrototypeState = {
        ...snap,
        sessions: [],
        activities: snap.activities.slice(-300),
        notifications: snap.notifications.slice(-100),
        messages: snap.messages.slice(-500),
      };
      const raw = JSON.stringify(slim);
      if (raw.length < 3_500_000) localStorage.setItem(CACHE_KEY(userId), raw);
    } catch {
      /* 空間不夠就算了 */
    }
  }, 800);
}

/** 登出時清掉快取 */
export function clearCachedSnapshots() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("oar:snapshot:")) localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}
