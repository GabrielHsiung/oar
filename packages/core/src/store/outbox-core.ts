/**
 * 待送佇列（outbox）的純邏輯：排序、持久化、退避重試、重新打開後重送、丟掉別人的工作、
 * 永久錯誤／網路錯誤分類、照片參照改寫。和網頁版 src/lib/store/outbox.ts 同一套語意，
 * 但所有平台能力都用注入的：
 *
 * - 儲存：`KV<StoredJob>`（網頁＝IndexedDB；App＝MMKV；測試＝memoryKV）
 * - 網路狀態：`isOnline()`（網頁＝navigator.onLine；App＝NetInfo）
 * - 觸發：呼叫端在「網路恢復」「回到前景」「重試按鈕」時呼叫 `kick(true)`；
 *   每 retryIntervalMs 的定時重試由這裡自己用 setTimeout 排（core 沒有 setInterval）。
 * - 多分頁互斥：`withLock`（網頁＝Web Locks；App 單一行程不需要）
 *
 * 目前只有 App（mobile/src/data/store.tsx 經由 ./live-engine.ts）使用；網頁版仍用自己的
 * src/lib/store/outbox.ts（行為不變）。之後網頁要共用時，把 IndexedDB 包成 KV、online/visibility
 * 事件接到 kick(true) 即可。
 */
import type { SyncOp } from "./diff";
import type { Row } from "./mappers";

/* ───────── 工作 ───────── */

export type OutboxJob =
  /** 差異寫入；progress = 已完成的 batchOps 步數（重送時從這裡接著做） */
  | { kind: "ops"; ops: SyncOp[]; reload?: boolean; progress?: number }
  | { kind: "rpc"; fn: string; args?: Record<string, unknown>; reload?: boolean }
  /**
   * 結束計時：main = 主紀錄（不到 1 分鐘時為 null）；ops = 其他差異（同時算進的任務、動態、里程碑…）。
   * rpcDone／minutes：finish_timer_v3 已經成功（之後只差 ops）。
   */
  | { kind: "finish"; tz: string; main: Row | null; ops: SyncOp[]; rpcDone?: boolean; minutes?: number; progress?: number };

export interface StoredJob {
  key: string;
  userId: string;
  /** 排序用（越大越晚） */
  seq: number;
  createdAt: number;
  /** 失敗後重試過幾次 */
  attempts: number;
  /** 之前有一次是「送出去但不知道伺服器有沒有收到」（網路中斷）：重送時要能接受「已經做過了」 */
  uncertain: boolean;
  /** 最近一次失敗的原因（給 SyncDot／「還沒送出」列顯示） */
  lastError?: string;
  job: OutboxJob;
}

/** 非同步 key-value（App 的 MMKV 是同步的，包成 Promise 即可） */
export interface KV<T> {
  all(): Promise<T[]>;
  get(key: string): Promise<T | undefined>;
  put(value: T): Promise<void>;
  del(key: string): Promise<void>;
}

/** 記憶體版（測試、沒有持久儲存時） */
export function memoryKV<T>(keyOf: (v: T) => string): KV<T> {
  const m = new Map<string, T>();
  return {
    all: async () => [...m.values()],
    get: async (k) => m.get(k),
    put: async (v) => void m.set(keyOf(v), v),
    del: async (k) => void m.delete(k),
  };
}

/* ───────── 錯誤分類 ───────── */

export interface Verdict {
  /** retry：留著等下次；drop：丟掉（永久錯誤） */
  verdict: "retry" | "drop";
  /** 這次失敗時伺服器可能其實已經做了 */
  uncertain: boolean;
}

export interface OutboxHooks {
  /** 執行一筆；save() 會把 job 目前的內容（進度、改寫過的參照）存回去 */
  exec(job: StoredJob, save: () => Promise<void>): Promise<void>;
  classify(error: unknown, job: StoredJob): Verdict;
  /** 永久錯誤被丟掉了（呼叫端顯示錯誤、重新讀取） */
  onDropped(error: unknown, job: StoredJob): void;
  /** 佇列清空了；reload = 期間有需要重新讀取的工作（RPC、失敗、重新打開時重送） */
  onDrained(info: { reload: boolean }): void;
  /** 失敗要重試（給狀態列顯示「網路不太穩」）；選填 */
  onRetry?(error: unknown, job: StoredJob): void;
}

export interface OutboxStatus {
  pending: number;
  syncing: boolean;
  /** 卡在退避中（上一次失敗、等下次再試） */
  blocked: boolean;
  lastError?: string;
}

export interface OutboxEnv {
  store: KV<StoredJob>;
  hooks: OutboxHooks;
  /** false＝明確沒網路：不嘗試送出（等 kick(true)） */
  isOnline(): boolean;
  /** 狀態變了（pending／syncing／blocked） */
  onStatus?(s: OutboxStatus): void;
  /** 多分頁互斥（網頁 Web Locks）；App 不用給 */
  withLock?<T>(name: string, fn: () => Promise<T>): Promise<T>;
  /** 第 n 次失敗後等多久再試（預設 BACKOFF_MS 表） */
  backoff?(attempts: number): number;
  /** 還有東西時多久自動再試一次（預設 30 秒；0＝不排） */
  retryIntervalMs?: number;
  now?(): number;
}

/** RN-UX §5.11：1s／3s／8s／30s／2m（之後都是 2 分鐘） */
export const BACKOFF_MS = [1000, 3000, 8000, 30_000, 120_000];
export const defaultBackoff = (attempts: number) => BACKOFF_MS[Math.min(BACKOFF_MS.length - 1, Math.max(0, attempts - 1))];
export const RETRY_INTERVAL_MS = 30_000;

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export class Outbox {
  private queue: StoredJob[] = [];
  private saving = new Map<string, Promise<void>>();
  private userId: string | null = null;
  private epoch = 0;
  private loaded: Promise<void> = Promise.resolve();
  private flushing: Promise<void> | null = null;
  private blocked = false;
  private reloadAfter = false;
  private lastSeq = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private intervalTimer: ReturnType<typeof setTimeout> | null = null;
  private lastStatus: OutboxStatus | null = null;
  private readonly now: () => number;

  constructor(private readonly env: OutboxEnv) {
    this.now = env.now ?? (() => Date.now());
  }

  get size() {
    return this.queue.length;
  }

  /** 已經從儲存載入這個人的待送工作 */
  get ready(): Promise<void> {
    return this.loaded;
  }

  /** 目前的工作（唯讀；測試、SyncDot 用） */
  get jobs(): readonly StoredJob[] {
    return this.queue;
  }

  get currentUser() {
    return this.userId;
  }

  /** 登入（或換人）：載入這個人的待送工作並開始送；別人的直接刪掉 */
  start(userId: string) {
    this.stop();
    const epoch = this.epoch;
    this.userId = userId;
    this.loaded = (async () => {
      let saved: StoredJob[] = [];
      try {
        saved = await this.env.store.all();
      } catch {
        /* 讀不到就當作沒有 */
      }
      if (epoch !== this.epoch) return;
      for (const j of saved) if (j && j.userId !== userId) void this.env.store.del(j.key).catch(() => {});
      const mine = saved.filter((j) => j && j.userId === userId && j.job && typeof j.seq === "number");
      const inMemory = new Set(this.queue.map((j) => j.key));
      this.queue = [...mine.filter((j) => !inMemory.has(j.key)), ...this.queue].sort((a, b) => a.seq - b.seq);
      for (const j of this.queue) this.lastSeq = Math.max(this.lastSeq, j.seq);
      // 上次沒送完的：送完後整份重讀一次（伺服器的結果為準）
      if (mine.length) this.reloadAfter = true;
      this.publish();
    })();
    this.armInterval();
    void this.loaded.then(() => this.kick());
  }

  /** 登出／換人：停止送出（儲存裡的工作留著，同一個人登入回來會再送） */
  stop() {
    this.epoch++;
    this.userId = null;
    this.queue = [];
    this.saving.clear();
    this.blocked = false;
    this.reloadAfter = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.intervalTimer) clearTimeout(this.intervalTimer);
    this.intervalTimer = null;
    this.publish();
  }

  /** 排一筆：先存進儲存（執行前會等它存好），再開始送 */
  enqueue(job: OutboxJob): StoredJob | null {
    if (!this.userId) return null;
    const now = this.now();
    this.lastSeq = Math.max(this.lastSeq + 1, now * 1000);
    const sj: StoredJob = { key: `${this.userId}:${this.lastSeq}`, userId: this.userId, seq: this.lastSeq, createdAt: now, attempts: 0, uncertain: false, job };
    this.queue.push(sj);
    this.saving.set(sj.key, this.persist(sj));
    this.publish();
    this.kick();
    return sj;
  }

  /** 使用者手動刪掉一筆（「還沒送出」列的刪除）；正在送的那筆不能刪 */
  discard(key: string): boolean {
    const sj = this.queue.find((j) => j.key === key);
    if (!sj) return false;
    if (this.flushing && this.queue[0] === sj && !this.blocked) return false;
    this.remove(sj);
    this.reloadAfter = true;
    this.publish();
    if (this.queue.length === 0) this.drained();
    return true;
  }

  /** 等目前這一輪送完（送完、或卡在離線） */
  async idle(): Promise<void> {
    await this.loaded;
    while (this.flushing) await this.flushing;
  }

  /** 把所有待送工作裡的照片參照換掉（pending: → sb:），有變的存回去 */
  rewrite(map: Map<string, string | null>) {
    for (const sj of this.queue) {
      const next = replaceRefs(sj.job, map);
      if (next !== sj.job) {
        sj.job = next;
        void this.persist(sj);
      }
    }
  }

  /** force：忽略退避，立刻再試（網路恢復、回到前景、重試按鈕） */
  kick(force = false) {
    if (force) {
      this.blocked = false;
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (!this.userId || this.flushing || (this.blocked && !force)) return;
    this.flushing = this.flush().finally(() => {
      this.flushing = null;
      this.publish();
    });
  }

  private armInterval() {
    const ms = this.env.retryIntervalMs ?? RETRY_INTERVAL_MS;
    if (!ms) return;
    const epoch = this.epoch;
    this.intervalTimer = setTimeout(() => {
      if (epoch !== this.epoch) return;
      if (this.queue.length) this.kick(true);
      this.armInterval();
    }, ms);
  }

  private persist(sj: StoredJob): Promise<void> {
    return this.env.store.put(sj).catch(() => {});
  }

  private remove(sj: StoredJob) {
    this.queue = this.queue.filter((j) => j !== sj);
    this.saving.delete(sj.key);
    void this.env.store.del(sj.key).catch(() => {});
  }

  private publish() {
    const next: OutboxStatus = {
      pending: this.queue.length,
      syncing: !!this.flushing && !this.blocked && this.queue.length > 0,
      blocked: this.blocked && this.queue.length > 0,
      lastError: this.queue.find((j) => j.lastError)?.lastError,
    };
    const p = this.lastStatus;
    if (p && p.pending === next.pending && p.syncing === next.syncing && p.blocked === next.blocked && p.lastError === next.lastError) return;
    this.lastStatus = next;
    this.env.onStatus?.(next);
  }

  private drained() {
    const reload = this.reloadAfter;
    this.reloadAfter = false;
    this.env.hooks.onDrained({ reload });
  }

  private async flush(): Promise<void> {
    await this.loaded;
    const epoch = this.epoch;
    while (epoch === this.epoch && this.queue.length) {
      if (!this.env.isOnline()) {
        this.blocked = true;
        break;
      }
      const head = this.queue[0];
      await this.saving.get(head.key);
      if (epoch !== this.epoch) return;
      this.publish();
      try {
        const run = async () => {
          // 送之前確認這筆還在（另一個分頁可能已經送掉了／使用者刪掉了）
          if (!(await this.env.store.get(head.key).catch(() => head))) return false;
          await this.env.hooks.exec(head, () => this.persist(head));
          return true;
        };
        const ran = this.env.withLock ? await this.env.withLock(`oar-outbox:${head.userId}`, run) : await run();
        if (epoch !== this.epoch) return;
        if (!ran) {
          this.queue = this.queue.filter((j) => j !== head);
          this.saving.delete(head.key);
          continue;
        }
        if ((head.job.kind === "ops" || head.job.kind === "rpc") && head.job.reload) this.reloadAfter = true;
        if (head.job.kind === "finish" || head.attempts > 0) this.reloadAfter = true;
        this.remove(head);
      } catch (e) {
        if (epoch !== this.epoch) return;
        const v = this.env.hooks.classify(e, head);
        this.reloadAfter = true;
        if (v.verdict === "retry") {
          head.attempts++;
          head.uncertain = head.uncertain || v.uncertain;
          head.lastError = errText(e);
          await this.persist(head);
          this.blocked = true;
          if (this.retryTimer) clearTimeout(this.retryTimer);
          this.retryTimer = setTimeout(() => {
            this.retryTimer = null;
            this.kick(true);
          }, (this.env.backoff ?? defaultBackoff)(head.attempts));
          this.env.hooks.onRetry?.(e, head);
          break;
        }
        this.remove(head);
        this.env.hooks.onDropped(e, head);
      }
    }
    if (epoch !== this.epoch) return;
    this.publish();
    if (this.queue.length === 0) this.drained();
  }
}

/* ───────── 照片參照 ───────── */

export const PENDING_PREFIX = "pending:";
export const isPendingRef = (v: unknown): boolean => typeof v === "string" && v.startsWith(PENDING_PREFIX);

/** 只走陣列與一般物件（Blob、Date、class instance 不進去） */
function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/** 找出一個值（工作、state）裡所有 pending: 參照 */
export function collectPendingRefs(value: unknown, out = new Set<string>()): string[] {
  if (typeof value === "string") {
    if (isPendingRef(value)) out.add(value);
  } else if (Array.isArray(value)) for (const v of value) collectPendingRefs(v, out);
  else if (isPlainObject(value)) for (const v of Object.values(value)) collectPendingRefs(v, out);
  return [...out];
}

/**
 * 把值裡完全等於某個參照的字串換掉（深層）。沒有變的部分保留原本的物件（React 不會整個重畫）。
 */
export function replaceRefs<T>(value: T, map: Map<string, string | null>): T {
  if (typeof value === "string") return (map.has(value) ? map.get(value) : value) as T;
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((v) => {
      const r = replaceRefs(v, map);
      if (r !== v) changed = true;
      return r;
    });
    return (changed ? next : value) as T;
  }
  if (isPlainObject(value)) {
    let out: Record<string, unknown> | null = null;
    for (const [k, v] of Object.entries(value)) {
      const r = replaceRefs(v, map);
      if (r !== v) (out ??= { ...value })[k] = r;
    }
    return (out ?? value) as T;
  }
  return value;
}

/**
 * 一筆工作會寫到哪些資料列（給 SyncDot：「這張卡片還沒送出」）。
 * ops 的 insert／update／delete、finish 的主紀錄、RPC 參數裡的 p_id／p.id。
 */
export function jobTargetIds(job: OutboxJob): string[] {
  const out: string[] = [];
  const fromOps = (ops: SyncOp[]) => {
    for (const op of ops) {
      if (op.kind === "insert") for (const r of op.rows) out.push(String(r.id));
      else if (op.kind === "update") out.push(op.id);
      else out.push(...op.ids);
    }
  };
  if (job.kind === "ops") fromOps(job.ops);
  else if (job.kind === "finish") {
    if (job.main) out.push(String(job.main.id));
    fromOps(job.ops);
  } else {
    const a = job.args ?? {};
    if (typeof a.p_id === "string") out.push(a.p_id);
    const p = a.p as Record<string, unknown> | undefined;
    if (p && typeof p.id === "string") out.push(p.id);
  }
  return out;
}

/** 上傳結果：ok／exists（之前其實傳上去了）／fail（永久失敗，例如沒有權限）；連不上請直接 throw */
export type UploadResult = "ok" | "exists" | "fail";

/** Storage 上傳錯誤 → 結果；連不上／5xx 回傳 "network"／"server"（呼叫端 throw SyncError） */
export function classifyStorageError(error: { name?: string; message: string; status?: number; statusCode?: string | number } | null): UploadResult | "network" | "server" {
  if (!error) return "ok";
  if (String(error.statusCode) === "409" || error.status === 409 || /already exists|duplicate/i.test(error.message)) return "exists";
  if (error.name === "StorageUnknownError" || /fetch|network|load failed|timeout|abort/i.test(error.message)) return "network";
  if ((error.status ?? 0) >= 500 || error.status === 429 || Number(error.statusCode) >= 500) return "server";
  return "fail";
}

/* ───────── 同步 key-value → KV（App 的 MMKV、測試的 Map） ───────── */

/** MMKV 形狀的同步儲存（react-native-mmkv v4 的 getString／set／remove／getAllKeys） */
export interface SyncKeyValue {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): unknown;
  getAllKeys(): string[];
}

/** 記憶體版 SyncKeyValue（測試用） */
export function memorySyncKV(): SyncKeyValue & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getString: (k) => map.get(k),
    set: (k, v) => void map.set(k, v),
    remove: (k) => map.delete(k),
    getAllKeys: () => [...map.keys()],
  };
}

/** 用一個前綴把同步儲存包成 KV（每筆一個 key，壞掉的 JSON 當作沒有） */
export function prefixedKV<T>(backend: SyncKeyValue, prefix: string, keyOf: (v: T) => string): KV<T> {
  const parse = (raw: string | undefined): T | undefined => {
    if (!raw) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  };
  return {
    all: async () =>
      backend
        .getAllKeys()
        .filter((k) => k.startsWith(prefix))
        .map((k) => parse(backend.getString(k)))
        .filter((v): v is T => v !== undefined),
    get: async (k) => parse(backend.getString(prefix + k)),
    put: async (v) => backend.set(prefix + keyOf(v), JSON.stringify(v)),
    del: async (k) => void backend.remove(prefix + k),
  };
}
