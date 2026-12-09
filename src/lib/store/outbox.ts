/**
 * 離線優先（正式模式）：待送佇列（outbox）＋離線照片暫存＋同步狀態。
 *
 * - 每一筆寫入（差異 ops、RPC、結束計時）先存進 IndexedDB 再執行；成功才刪掉。
 * - 連不上（沒網路／伺服器 5xx）：留在佇列，依 1s→2s→4s…最多 30s 退避重試；
 *   另外在 `online`、回到前景、每 30 秒也會再試。順序永遠照排進來的順序。
 * - 永久錯誤（RLS／constraint／驗證）：由呼叫端判斷後丟掉，不讓一筆壞資料卡住整個佇列。
 * - 重新打開 App：登入（知道是誰）後才載入「這個人」的待送工作重送；別人的直接刪掉。
 * - 照片：離線拍的照片存成 blob，參照字串是 `pending:<uuid>`；送出用到它的工作之前先上傳，
 *   再把所有待送工作與本地畫面裡的參照換成 `sb:<path>`。
 *
 * 這個檔案不碰 Supabase：上傳／執行都由 live-sync.ts 傳進來，方便用假的 client 測試。
 * 沒有 IndexedDB（Node 測試、Safari 私密瀏覽）時退回記憶體（重新整理就沒了，但不會壞）。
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
  job: OutboxJob;
}

/* ───────── 小小的 IndexedDB 包裝（沒有新依賴） ───────── */

export interface KV<T> {
  all(): Promise<T[]>;
  get(key: string): Promise<T | undefined>;
  put(value: T): Promise<void>;
  del(key: string): Promise<void>;
}

const DB_NAME = "oar-offline";
const DB_VERSION = 1;
const STORES = { jobs: "key", photos: "ref" } as const;
type StoreName = keyof typeof STORES;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, keyPath] of Object.entries(STORES)) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexedDB open failed"));
    req.onblocked = () => reject(new Error("indexedDB blocked"));
  });
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

function idbRequest<R>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
  return openDb().then(
    (db) =>
      new Promise<R>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error ?? req.error ?? new Error("indexedDB error"));
        tx.onabort = () => reject(tx.error ?? new Error("indexedDB aborted"));
      }),
  );
}

/** 記憶體版（測試、沒有 IndexedDB 時） */
export function memoryKV<T>(keyOf: (v: T) => string): KV<T> {
  const m = new Map<string, T>();
  return {
    all: async () => [...m.values()],
    get: async (k) => m.get(k),
    put: async (v) => void m.set(keyOf(v), v),
    del: async (k) => void m.delete(k),
  };
}

/** IndexedDB 版；打不開就自動改用記憶體 */
function idbKV<T>(store: StoreName, keyOf: (v: T) => string): KV<T> {
  const mem = memoryKV<T>(keyOf);
  let broken = typeof indexedDB === "undefined";
  const tryIdb = async <R>(idb: () => Promise<R>, fallback: () => Promise<R>): Promise<R> => {
    if (broken) return fallback();
    try {
      return await idb();
    } catch {
      broken = true;
      return fallback();
    }
  };
  return {
    all: () => tryIdb(() => idbRequest<T[]>(store, "readonly", (s) => s.getAll() as IDBRequest<T[]>), mem.all),
    get: (k) => tryIdb(() => idbRequest<T | undefined>(store, "readonly", (s) => s.get(k) as IDBRequest<T | undefined>), () => mem.get(k)),
    put: (v) => tryIdb(() => idbRequest(store, "readwrite", (s) => s.put(v)).then(() => undefined), () => mem.put(v)),
    del: (k) => tryIdb(() => idbRequest(store, "readwrite", (s) => s.delete(k)).then(() => undefined), () => mem.del(k)),
  };
}

let jobsKV: KV<StoredJob> | null = null;
export const defaultJobStore = (): KV<StoredJob> => (jobsKV ??= idbKV<StoredJob>("jobs", (j) => j.key));

/* ───────── 同步狀態（給 OfflineBadge） ───────── */

export interface SyncStatus {
  online: boolean;
  /** 還沒送出的工作數 */
  pending: number;
  /** 正在送 */
  syncing: boolean;
  /** 第一次打開就連不上、手上也沒有快照：顯示離線畫面而不是空房間 */
  noData: boolean;
}

const isBrowser = typeof window !== "undefined";
export const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;

let status: SyncStatus = { online: !isOffline(), pending: 0, syncing: false, noData: false };
const subscribers = new Set<() => void>();
let retryHandler: (() => void) | null = null;

export function getSyncStatus(): SyncStatus {
  return status;
}

const SERVER_STATUS: SyncStatus = { online: true, pending: 0, syncing: false, noData: false };
export const getServerSyncStatus = () => SERVER_STATUS;

export function setSyncStatus(patch: Partial<SyncStatus>) {
  const next = { ...status, ...patch };
  if (next.online === status.online && next.pending === status.pending && next.syncing === status.syncing && next.noData === status.noData) return;
  status = next;
  for (const fn of subscribers) fn();
}

const onNetChange = () => setSyncStatus({ online: !isOffline() });

export function subscribeSyncStatus(fn: () => void): () => void {
  if (subscribers.size === 0 && isBrowser) {
    window.addEventListener("online", onNetChange);
    window.addEventListener("offline", onNetChange);
    onNetChange();
  }
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
    if (subscribers.size === 0 && isBrowser) {
      window.removeEventListener("online", onNetChange);
      window.removeEventListener("offline", onNetChange);
    }
  };
}

/** 「重試」按鈕：由 LiveSync 註冊（重新讀取＋送出佇列） */
export function setRetryHandler(fn: (() => void) | null) {
  retryHandler = fn;
}
export function retrySyncNow() {
  retryHandler?.();
}

/* ───────── 佇列 ───────── */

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
  onDropped(error: unknown, job: StoredJob): void;
  /** 佇列清空了；reload = 期間有需要重新讀取的工作（RPC、失敗、重新打開時重送） */
  onDrained(info: { reload: boolean }): void;
}

export const RETRY_INTERVAL_MS = 30_000;
export const backoffMs = (attempts: number) => Math.min(30_000, 1000 * 2 ** Math.max(0, attempts - 1));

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
  private interval: ReturnType<typeof setInterval> | null = null;
  private detach: (() => void) | null = null;

  constructor(
    private readonly store: KV<StoredJob>,
    private readonly hooks: OutboxHooks,
  ) {}

  get size() {
    return this.queue.length;
  }

  /** 已經從 IndexedDB 載入這個人的待送工作 */
  get ready(): Promise<void> {
    return this.loaded;
  }

  /** 目前的工作（測試、改寫參照用） */
  get jobs(): readonly StoredJob[] {
    return this.queue;
  }

  /** 登入（或換人）：載入這個人的待送工作並開始送；別人的直接刪掉 */
  start(userId: string) {
    this.stop();
    const epoch = this.epoch;
    this.userId = userId;
    this.loaded = (async () => {
      let saved: StoredJob[] = [];
      try {
        saved = await this.store.all();
      } catch {
        /* 讀不到就當作沒有 */
      }
      if (epoch !== this.epoch) return;
      for (const j of saved) if (j.userId !== userId) void this.store.del(j.key).catch(() => {});
      const mine = saved.filter((j) => j.userId === userId && j.job && typeof j.seq === "number");
      const inMemory = new Set(this.queue.map((j) => j.key));
      this.queue = [...mine.filter((j) => !inMemory.has(j.key)), ...this.queue].sort((a, b) => a.seq - b.seq);
      for (const j of this.queue) this.lastSeq = Math.max(this.lastSeq, j.seq);
      // 上次沒送完的：送完後整份重讀一次（伺服器的結果為準）
      if (mine.length) this.reloadAfter = true;
      this.publish();
    })();
    if (isBrowser) {
      const kick = () => this.kick(true);
      const onVisible = () => {
        if (document.visibilityState === "visible") kick();
      };
      window.addEventListener("online", kick);
      document.addEventListener("visibilitychange", onVisible);
      this.interval = setInterval(() => {
        if (this.queue.length) this.kick(true);
      }, RETRY_INTERVAL_MS);
      this.detach = () => {
        window.removeEventListener("online", kick);
        document.removeEventListener("visibilitychange", onVisible);
      };
    }
    void this.loaded.then(() => this.kick());
  }

  /** 登出／換人：停止送出（IndexedDB 裡的工作留著，同一個人登入回來會再送） */
  stop() {
    this.epoch++;
    this.userId = null;
    this.queue = [];
    this.saving.clear();
    this.blocked = false;
    this.reloadAfter = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    this.detach?.();
    this.detach = null;
    this.publish();
  }

  /** 排一筆：先存進 IndexedDB（執行前會等它存好），再開始送 */
  enqueue(job: OutboxJob): StoredJob | null {
    if (!this.userId) return null;
    const now = Date.now();
    this.lastSeq = Math.max(this.lastSeq + 1, now * 1000);
    const sj: StoredJob = { key: `${this.userId}:${this.lastSeq}`, userId: this.userId, seq: this.lastSeq, createdAt: now, attempts: 0, uncertain: false, job };
    this.queue.push(sj);
    this.saving.set(sj.key, this.persist(sj));
    this.publish();
    this.kick();
    return sj;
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

  /** force：忽略退避，立刻再試（online、回到前景、重試按鈕） */
  kick(force = false) {
    if (force) {
      this.blocked = false;
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.flushing || (this.blocked && !force)) return;
    this.flushing = this.flush().finally(() => {
      this.flushing = null;
      this.publish();
    });
  }

  private persist(sj: StoredJob): Promise<void> {
    return this.store.put(sj).catch(() => {});
  }

  private remove(sj: StoredJob) {
    this.queue = this.queue.filter((j) => j !== sj);
    this.saving.delete(sj.key);
    void this.store.del(sj.key).catch(() => {});
  }

  private publish() {
    setSyncStatus({ pending: this.queue.length, syncing: !!this.flushing && !this.blocked && this.queue.length > 0 });
  }

  private async flush(): Promise<void> {
    await this.loaded;
    const epoch = this.epoch;
    while (epoch === this.epoch && this.queue.length) {
      if (isOffline()) {
        this.blocked = true;
        break;
      }
      const head = this.queue[0];
      await this.saving.get(head.key);
      if (epoch !== this.epoch) return;
      this.publish();
      try {
        // 同時開兩個分頁：一次只有一個分頁在送；送之前確認這筆還在（另一個分頁可能已經送掉了）
        const ran = await withLock(`oar-outbox:${head.userId}`, async () => {
          if (!(await this.store.get(head.key).catch(() => head))) return false;
          await this.hooks.exec(head, () => this.persist(head));
          return true;
        });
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
        const v = this.hooks.classify(e, head);
        this.reloadAfter = true;
        if (v.verdict === "retry") {
          head.attempts++;
          head.uncertain = head.uncertain || v.uncertain;
          await this.persist(head);
          this.blocked = true;
          if (this.retryTimer) clearTimeout(this.retryTimer);
          this.retryTimer = setTimeout(() => {
            this.retryTimer = null;
            this.kick(true);
          }, backoffMs(head.attempts));
          break;
        }
        this.remove(head);
        this.hooks.onDropped(e, head);
      }
    }
    if (epoch !== this.epoch) return;
    this.publish();
    if (this.queue.length === 0) {
      const reload = this.reloadAfter;
      this.reloadAfter = false;
      this.hooks.onDrained({ reload });
    }
  }
}

/** Web Locks（多分頁互斥）；不支援的瀏覽器直接執行 */
async function withLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks?.request) return fn();
  return locks.request(name, fn) as Promise<T>;
}

/* ───────── 照片參照 ───────── */

export const PENDING_PREFIX = "pending:";
export const isPendingRef = (v: unknown): boolean => typeof v === "string" && v.startsWith(PENDING_PREFIX);

/** 找出一個值（工作、state）裡所有 pending: 參照 */
export function collectPendingRefs(value: unknown, out = new Set<string>()): string[] {
  if (typeof value === "string") {
    if (isPendingRef(value)) out.add(value);
  }
  else if (Array.isArray(value)) for (const v of value) collectPendingRefs(v, out);
  else if (value && typeof value === "object" && !(value instanceof Blob)) for (const v of Object.values(value)) collectPendingRefs(v, out);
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
  if (value && typeof value === "object" && !(value instanceof Blob)) {
    let out: Record<string, unknown> | null = null;
    for (const [k, v] of Object.entries(value)) {
      const r = replaceRefs(v, map);
      if (r !== v) (out ??= { ...(value as Record<string, unknown>) })[k] = r;
    }
    return (out ?? value) as T;
  }
  return value;
}

/* ───────── 離線照片 ───────── */

export interface PendingPhoto {
  ref: string;
  userId: string;
  /** 上傳到 Storage 的路徑（拍下時就決定，重送也是同一個檔名） */
  path: string;
  /** 上傳成功後清掉 */
  blob: Blob | null;
  createdAt: number;
  /** 上傳成功後的 sb: 參照 */
  uploaded?: string;
}

let photosKV: KV<PendingPhoto> | null = null;
const photoStore = () => (photosKV ??= idbKV<PendingPhoto>("photos", (p) => p.ref));
/** 測試用：換成記憶體版 */
export function setPhotoStoreForTests(kv: KV<PendingPhoto>) {
  photosKV = kv;
}

/** 這台裝置上有的照片 → object URL（pending: 與它上傳後的 sb: 都對得到，換參照時畫面不閃） */
const localUrls = new Map<string, string>();
const makeUrl = (b: Blob) => (typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(b) : null);

export function localPhotoUrl(ref: string): string | null {
  return localUrls.get(ref) ?? null;
}

/** 存一張還沒上傳的照片，回傳 pending: 參照 */
export async function savePendingPhoto(blob: Blob, path: string, userId: string): Promise<string> {
  const ref = `${PENDING_PREFIX}${crypto.randomUUID()}`;
  await photoStore().put({ ref, userId, path, blob, createdAt: Date.now() });
  const url = makeUrl(blob);
  if (url) localUrls.set(ref, url);
  return ref;
}

/** 顯示用：pending: → object URL；已經上傳 → { uploaded: "sb:…" } */
export async function readPendingPhoto(ref: string): Promise<{ url: string } | { uploaded: string } | null> {
  const hit = localUrls.get(ref);
  if (hit) return { url: hit };
  const p = await photoStore()
    .get(ref)
    .catch(() => undefined);
  if (!p) return null;
  if (p.blob) {
    const url = makeUrl(p.blob);
    if (url) {
      localUrls.set(ref, url);
      return { url };
    }
  }
  return p.uploaded ? { uploaded: p.uploaded } : null;
}

export async function deletePendingPhoto(ref: string): Promise<void> {
  const url = localUrls.get(ref);
  if (url) URL.revokeObjectURL?.(url);
  localUrls.delete(ref);
  await photoStore()
    .del(ref)
    .catch(() => {});
}

/** 上傳結果：ok／exists（之前其實傳上去了）／fail（永久失敗，例如沒有權限）；連不上請直接 throw */
export type UploadResult = "ok" | "exists" | "fail";

/**
 * 上傳一張離線照片。回傳 sb: 參照；找不到檔案或永久失敗回傳 null（參照會被換成 null，紀錄照樣存）。
 * 連不上時 uploader 會 throw，整個工作留在佇列。
 */
export async function uploadPendingPhoto(ref: string, uploader: (path: string, blob: Blob) => Promise<UploadResult>): Promise<string | null> {
  const store = photoStore();
  const p = await store.get(ref).catch(() => undefined);
  if (!p) return null;
  if (p.uploaded) return p.uploaded;
  if (!p.blob) return null;
  const res = await uploader(p.path, p.blob);
  if (res === "fail") return null;
  const sb = `sb:${p.path}`;
  // 留下對照（其他分頁／快照裡還可能是 pending:），blob 不用再存
  await store.put({ ...p, blob: null, uploaded: sb }).catch(() => {});
  const url = localUrls.get(ref);
  if (url) localUrls.set(sb, url);
  return sb;
}

/** 佇列清空後清理：已上傳的對照、超過 maxAgeMs 還沒用到的照片 */
export async function purgePendingPhotos(userId: string, maxAgeMs = 24 * 3600_000): Promise<void> {
  const store = photoStore();
  const all = await store.all().catch(() => [] as PendingPhoto[]);
  const now = Date.now();
  for (const p of all) {
    const old = now - p.createdAt > maxAgeMs;
    if (p.userId !== userId || old || (p.uploaded && now - p.createdAt > 3600_000)) await store.del(p.ref).catch(() => {});
  }
}
