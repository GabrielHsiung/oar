/**
 * 離線照片（App）：拍下時先存成本機檔案，參照字串是 `pending:<uuid>`；
 * 待送佇列送出用到它的工作之前先上傳到 Storage（路徑規則和網頁 photos.ts 一樣：
 * `{roomId}/{userId}/{uuid}.jpg`，拍下時就決定，重送也是同一個檔名），再把參照換成 `sb:<path>`。
 *
 * 平台無關：索引存在同步 key-value（App＝MMKV），讀檔／上傳／刪檔由呼叫端注入（App＝expo-file-system＋supabase）。
 * 上傳後留著「sb: → 本機檔」的對照一小時：畫面從 pending: 換成 sb: 時直接用本機檔，不閃、不重下載。
 */
import { classifyStorageError, PENDING_PREFIX, type SyncKeyValue, type UploadResult } from "./outbox-core";
import { NETWORK_MESSAGE, SyncError } from "./supabase-backend";

export interface PendingPhotoEntry {
  ref: string;
  userId: string;
  /** Storage 路徑（不含 sb:） */
  path: string;
  /** 本機檔案 URI（file://…） */
  file: string;
  createdAt: number;
  /** 上傳成功後的 sb: 參照 */
  uploaded?: string;
}

export type StorageUploadError = { name?: string; message: string; status?: number; statusCode?: string | number } | null;

export interface PendingPhotoDeps {
  kv: SyncKeyValue;
  /** 上傳本機檔到 Storage（upsert: false）；回傳 supabase 的 error；連不上可以直接 throw */
  uploadFile(path: string, file: string): Promise<{ error: StorageUploadError }>;
  fileExists(file: string): boolean;
  deleteFile(file: string): void;
  now?(): number;
  /** 上傳完的對照留多久（預設 1 小時） */
  keepUploadedMs?: number;
  /** 一直沒被用到（沒有工作參照它）的照片留多久（預設 24 小時） */
  keepUnusedMs?: number;
}

const PREFIX = "photo:";

export function createPendingPhotos(deps: PendingPhotoDeps) {
  const now = deps.now ?? (() => Date.now());
  const keepUploaded = deps.keepUploadedMs ?? 3600_000;
  const keepUnused = deps.keepUnusedMs ?? 24 * 3600_000;
  /** ref 或 sb: → 本機檔（畫面同步查，不碰儲存） */
  let local: Map<string, string> | null = null;
  const inflight = new Map<string, Promise<string | null>>();

  const read = (ref: string): PendingPhotoEntry | undefined => {
    const raw = deps.kv.getString(PREFIX + ref);
    if (!raw) return undefined;
    try {
      return JSON.parse(raw) as PendingPhotoEntry;
    } catch {
      return undefined;
    }
  };
  const all = (): PendingPhotoEntry[] =>
    deps.kv
      .getAllKeys()
      .filter((k) => k.startsWith(PREFIX))
      .map((k) => read(k.slice(PREFIX.length)))
      .filter((e): e is PendingPhotoEntry => !!e);
  const index = () => {
    if (!local) {
      local = new Map();
      for (const e of all()) {
        local.set(e.ref, e.file);
        if (e.uploaded) local.set(e.uploaded, e.file);
      }
    }
    return local;
  };
  const write = (e: PendingPhotoEntry) => {
    deps.kv.set(PREFIX + e.ref, JSON.stringify(e));
    const m = index();
    m.set(e.ref, e.file);
    if (e.uploaded) m.set(e.uploaded, e.file);
  };
  const drop = (e: PendingPhotoEntry) => {
    deps.kv.remove(PREFIX + e.ref);
    const m = index();
    m.delete(e.ref);
    if (e.uploaded) m.delete(e.uploaded);
    try {
      deps.deleteFile(e.file);
    } catch {
      /* 檔案已經不在 */
    }
  };

  return {
    /** 登記一張剛存好的本機照片；回傳 pending: 參照 */
    add(input: { id: string; userId: string; path: string; file: string }): string {
      const ref = `${PENDING_PREFIX}${input.id}`;
      write({ ref, userId: input.userId, path: input.path, file: input.file, createdAt: now() });
      return ref;
    },

    get: read,
    all,

    /** 這台裝置上有的本機檔（pending: 與它上傳後的 sb: 都對得到）；檔案被刪了就回傳 null */
    localFile(ref: string): string | null {
      return index().get(ref) ?? null;
    },

    /**
     * 上傳（待送佇列呼叫）。回傳 sb: 參照；找不到紀錄／檔案或永久失敗回傳 null。
     * 連不上／伺服器暫時有問題：throw SyncError（工作留在佇列）。同一張同時只傳一次。
     */
    upload(ref: string): Promise<string | null> {
      const hit = inflight.get(ref);
      if (hit) return hit;
      const p = (async (): Promise<string | null> => {
        const e = read(ref);
        if (!e) return null;
        if (e.uploaded) return e.uploaded;
        if (!deps.fileExists(e.file)) {
          deps.kv.remove(PREFIX + ref);
          index().delete(ref);
          return null;
        }
        let res: UploadResult | "network" | "server";
        try {
          const { error } = await deps.uploadFile(e.path, e.file);
          res = classifyStorageError(error);
          if (res === "server") throw new SyncError(error?.message ?? "storage error", false, "server");
        } catch (err) {
          if (err instanceof SyncError) throw err;
          throw new SyncError(NETWORK_MESSAGE, true, "network", String(err));
        }
        if (res === "network") throw new SyncError(NETWORK_MESSAGE, true, "network");
        if (res === "fail") return null;
        const sb = `sb:${e.path}`;
        write({ ...e, uploaded: sb });
        return sb;
      })().finally(() => inflight.delete(ref));
      inflight.set(ref, p);
      return p;
    },

    /** 不要了（還沒送出就刪掉的紀錄） */
    remove(ref: string) {
      const e = read(ref);
      if (e) drop(e);
    },

    /** 佇列清空後：別人的、上傳完超過 1 小時的、超過 24 小時都沒被用到的 → 刪掉（檔案一起） */
    purge(userId: string) {
      const t = now();
      for (const e of all()) {
        const age = t - e.createdAt;
        if (e.userId !== userId || (e.uploaded && age > keepUploaded) || (!e.uploaded && age > keepUnused)) drop(e);
      }
    },
  };
}

export type PendingPhotos = ReturnType<typeof createPendingPhotos>;
