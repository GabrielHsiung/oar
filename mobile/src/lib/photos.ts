import { useEffect, useState, useSyncExternalStore } from "react";
import { Directory, File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { createPendingPhotos } from "@paipai/core/store/pending-photos";
import { isPendingRef } from "@paipai/core/store/outbox-core";
import { outboxStorage } from "@/data/local";
import { supabase } from "./supabase";
import { tr } from "@/i18n";

/**
 * 照片（和網頁版 src/lib/photos.ts 同一套參照規則）：
 * - `sb:{roomId}/{userId}/{uuid}.jpg`：Supabase Storage 私人 bucket `photos`，拿 1 小時的簽名網址
 * - `pending:{uuid}`：這台裝置拍的、還沒上傳的照片；檔案在 `documentDirectory/outbox/{uuid}.jpg`，
 *   索引在 MMKV（paipai-outbox）。待送佇列送出用到它的工作之前先上傳（@paipai/core/store/pending-photos），
 *   再把所有參照換成 sb:。別台裝置的 pending: 看不到（null）。
 * - 其他（https、file://、data:）：直接用
 *
 * 用法（相機）：
 *   const ref = await savePendingPhoto(manipulated.uri, roomId);   // 立刻回來，不碰網路
 *   actions.startTimer(roomId, taskId, { photo: ref })              // 或 addRecord／sendMessage…
 *   const uri = usePhotoUri(ref)                                     // 顯示（本機檔或簽名網址）
 *
 * 壓縮／裁切由呼叫端先做（RN-UX §5.1：expo-image-manipulator 正方形、長邊 1440、JPEG 0.8）。
 */
const BUCKET = "photos";

/**
 * 示範模式（EXPO_PUBLIC_DEMO=1）：`demo:<n>`＝App 內建的範例照片；拍的照片直接用本機 file://（不上傳）。
 * 常數條件裡的 require：一般建置不會打包示範的程式與圖片。
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const demoModule = process.env.EXPO_PUBLIC_DEMO === "1" ? (require("@/data/demo") as typeof import("@/data/demo")) : null;

/* ───────── 離線照片 ───────── */

/** 目前登入的人（DataProvider 設定）：決定 Storage 路徑 {roomId}/{userId}/… */
let photoUser: string | null = null;
export function setPhotoUser(userId: string | null) {
  photoUser = userId;
}

const outboxDir = () => {
  const dir = new Directory(Paths.document, "outbox");
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
};

export const pendingPhotos = createPendingPhotos({
  kv: outboxStorage,
  async uploadFile(path, file) {
    const bytes = await new File(file).arrayBuffer();
    return supabase.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg", upsert: false });
  },
  fileExists: (file) => {
    try {
      return new File(file).exists;
    } catch {
      return false;
    }
  },
  deleteFile: (file) => {
    const f = new File(file);
    if (f.exists) f.delete();
  },
});

/** 有新的本機照片／上傳完：讓 usePhotoUri 重新查（換成本機檔） */
let localVersion = 0;
const localListeners = new Set<() => void>();
function bumpLocal() {
  localVersion++;
  localListeners.forEach((l) => l());
}
const subscribeLocal = (l: () => void) => {
  localListeners.add(l);
  return () => localListeners.delete(l);
};

/**
 * 拍好的本機照片（file://，通常在 cache）→ 複製到 documentDirectory/outbox → 回傳 `pending:` 參照。
 * 不碰網路、離線也立刻成功；之後把參照放進任何 action（startTimer／finishTimer／addRecord／sendMessage…），
 * 待送佇列會先上傳再送那筆資料。
 */
export async function savePendingPhoto(localUri: string, roomId: string): Promise<string> {
  if (demoModule) {
    // 示範模式：內建範例照片直接當參照；其他（拍的、相簿選的）複製到 App 資料夾、用 file://
    if (!/^(file|content):/.test(localUri)) return localUri;
    const dir = new Directory(Paths.document, "demo-photos");
    if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
    const dest = new File(dir, `${randomUUID()}.jpg`);
    await new File(localUri).copy(dest);
    return dest.uri;
  }
  const userId = photoUser ?? (await supabase.auth.getSession()).data.session?.user.id ?? null;
  if (!userId) throw new Error(tr("system.pleaseSignInFirst"));
  if (!roomId) throw new Error(tr("system.pickAJourneyFirst"));
  const id = randomUUID();
  const dest = new File(outboxDir(), `${id}.jpg`);
  const src = new File(localUri);
  await src.copy(dest);
  const ref = pendingPhotos.add({ id, userId, path: `${roomId}/${userId}/${id}.jpg`, file: dest.uri });
  bumpLocal();
  return ref;
}

/** 還沒送出就不要了（例如拍完按取消）：刪掉本機檔 */
export function discardPendingPhoto(ref: string | null | undefined) {
  if (!ref || !isPendingRef(ref)) return;
  pendingPhotos.remove(ref);
  bumpLocal();
}

/** 給同步引擎：上傳／清理（上傳後通知畫面） */
export const photoUploader = {
  async upload(ref: string) {
    const sb = await pendingPhotos.upload(ref);
    bumpLocal();
    return sb;
  },
  async purge(userId: string) {
    pendingPhotos.purge(userId);
    bumpLocal();
  },
};

/* ───────── 簽名網址（同一瞬間的合成一次 createSignedUrls） ───────── */

const cache = new Map<string, { url: string; expires: number }>();
const pending = new Map<string, Promise<string | null>>();
let batch: { path: string; resolve: (u: string | null) => void }[] = [];
let batchTimer: ReturnType<typeof setTimeout> | null = null;

async function flushBatch() {
  const jobs = batch;
  batch = [];
  batchTimer = null;
  const paths = [...new Set(jobs.map((j) => j.path))];
  const got = new Map<string, string>();
  try {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
    if (!error && data) for (const d of data) if (d.path && d.signedUrl && !d.error) got.set(d.path, d.signedUrl);
  } catch {
    /* 網路錯誤：這批都當作拿不到，下次再試 */
  }
  for (const [path, url] of got) cache.set(path, { url, expires: Date.now() + 50 * 60_000 });
  for (const j of jobs) j.resolve(got.get(j.path) ?? null);
}

function signedUrl(path: string): Promise<string | null> {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.url);
  const inflight = pending.get(path);
  if (inflight) return inflight;
  const p = new Promise<string | null>((resolve) => {
    batch.push({ path, resolve });
    if (!batchTimer) batchTimer = setTimeout(() => void flushBatch(), 16);
  }).finally(() => pending.delete(path));
  pending.set(path, p);
  return p;
}

/* ───────── 顯示 ───────── */

export interface PhotoSource {
  uri: string;
  /** 給 expo-image 的快取鍵（不含簽名參數）＝照片參照 */
  cacheKey: string;
}

/** 同步能拿到的來源：本機檔（pending:／剛上傳的 sb:）、快取的簽名網址、直接網址 */
function cachedSource(ref: string): PhotoSource | null {
  if (demoModule && ref.startsWith("demo:")) {
    const uri = demoModule.demoPhotoUri(ref);
    return uri ? { uri, cacheKey: ref } : null;
  }
  if (ref.startsWith("sb:") || isPendingRef(ref)) {
    const file = pendingPhotos.localFile(ref);
    if (file) return { uri: file, cacheKey: ref };
    if (isPendingRef(ref)) return null;
    const hit = cache.get(ref.slice(3));
    return hit && hit.expires > Date.now() ? { uri: hit.url, cacheKey: ref } : null;
  }
  return { uri: ref, cacheKey: ref.length > 200 ? ref.slice(0, 64) + ref.length : ref };
}

/** 照片參照 → expo-image 的 source（還在拿網址、或別台裝置的離線照片時回傳 null） */
export function usePhotoSource(ref: string | null | undefined): PhotoSource | null {
  // 本機照片有變（剛拍、剛上傳、清掉）時重新查
  useSyncExternalStore(subscribeLocal, () => localVersion);
  const [got, setGot] = useState<{ ref: string; src: PhotoSource | null } | null>(null);
  const now = ref ? cachedSource(ref) : null;
  useEffect(() => {
    if (!ref || !ref.startsWith("sb:") || cachedSource(ref)) return;
    let alive = true;
    void signedUrl(ref.slice(3)).then((url) => {
      if (alive) setGot({ ref, src: url ? { uri: url, cacheKey: ref } : null });
    });
    return () => {
      alive = false;
    };
  }, [ref]);
  if (!ref) return null;
  if (now) return now;
  return got?.ref === ref ? got.src : null;
}

/** 照片參照 → 可以顯示的 URI（本機 file:// 或簽名網址）；拿不到時 null */
export function usePhotoUri(ref: string | null | undefined): string | null {
  return usePhotoSource(ref)?.uri ?? null;
}

/** 非 hook 版（分享、存相簿用）：本機檔優先，否則簽名網址 */
export async function resolvePhotoUri(ref: string | null | undefined): Promise<string | null> {
  if (!ref) return null;
  const now = cachedSource(ref);
  if (now) return now.uri;
  if (ref.startsWith("sb:")) return signedUrl(ref.slice(3));
  return null;
}
