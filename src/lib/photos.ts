"use client";

/**
 * 照片（紀錄照片、聊天照片、房間封面）
 *
 * 照片在資料裡存成一個「參照字串」：
 * - 示範模式：壓縮後的 data URL（只存在這台瀏覽器）
 * - 正式模式：`sb:{room_id}/{user_id}/{uuid}.jpg`，存在 Supabase Storage 的私人 bucket `photos`，
 *   只有房間成員拿得到短期簽名網址（RLS 見 migration 20261202000000_v3_features.sql）
 * - 正式模式離線（或上傳時斷線）：`pending:{uuid}`，照片先存在這台裝置的 IndexedDB，
 *   待送佇列送出用到它的紀錄之前會先上傳、把參照換成 sb:（store/outbox.ts）
 *
 * 用法：
 *   const ref = await uploadPhoto(file, roomId, userId);   // 先上傳
 *   actions.addRecord({ ..., photo: ref });               // 再存參照
 *   <Photo refValue={record.photo} />                      // 顯示
 */
import { useEffect, useState } from "react";
import { deletePendingPhoto, isOffline, isPendingRef, localPhotoUrl, readPendingPhoto, savePendingPhoto } from "./store/outbox";
import { getSupabaseBrowserClient } from "./supabase/client";
import { isSupabaseConfigured } from "./supabase/config";

const BUCKET = "photos";

/** 把圖片縮到最長邊 maxSide 並轉成 JPEG */
async function compress(file: File, maxSide: number, quality: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  let width: number;
  let height: number;
  let draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  if (bitmap) {
    width = bitmap.width;
    height = bitmap.height;
    draw = (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h);
  } else {
    // Safari 舊版沒有 createImageBitmap 的 fallback
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("讀不到這張圖片"));
      el.src = url;
    });
    width = img.naturalWidth;
    height = img.naturalHeight;
    draw = (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
  }
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("瀏覽器不支援圖片處理");
  draw(ctx, w, h);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("圖片轉換失敗"))), "image/jpeg", quality),
  );
}

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("讀取圖片失敗"));
    r.readAsDataURL(b);
  });

/** 上傳一張照片，回傳要存進資料的參照字串 */
export async function uploadPhoto(file: File, roomId: string, userId: string): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("請選擇圖片檔");
  if (!isSupabaseConfigured) {
    // 示範模式：存小一點，避免塞爆 localStorage
    return blobToDataUrl(await compress(file, 720, 0.7));
  }
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("尚未連線");
  const blob = await compress(file, 1600, 0.82);
  const path = `${roomId}/${userId}/${crypto.randomUUID()}.jpg`;
  // 沒網路：先存在手機上，連上後由待送佇列上傳（畫面馬上看得到）
  if (isOffline()) return savePendingPhoto(blob, path, userId);
  let error: { name?: string; message: string; status?: number } | null;
  try {
    ({ error } = await client.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false }));
  } catch {
    return savePendingPhoto(blob, path, userId);
  }
  if (!error) return `sb:${path}`;
  // 傳到一半斷線、或伺服器暫時有問題：一樣先存在手機上
  if (error.name === "StorageUnknownError" || /fetch|network|load failed/i.test(error.message) || (error.status ?? 0) >= 500) {
    return savePendingPhoto(blob, path, userId);
  }
  throw new Error("照片上傳失敗，請再試一次");
}

/** 上傳頭像（正方形裁切、512px）。正式模式存在 photos bucket 的 avatars/{user_id}/ */
export async function uploadAvatar(file: File, userId: string): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("請選擇圖片檔");
  if (!isSupabaseConfigured) return blobToDataUrl(await compress(file, 256, 0.75));
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("尚未連線");
  const blob = await compress(file, 512, 0.85);
  const path = `avatars/${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await client.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error("頭像上傳失敗，請再試一次");
  return `sb:${path}`;
}

/** 意見回饋的截圖：正式模式存在 photos bucket 的 feedback/{user_id}/（只有自己和後台看得到） */
export async function uploadFeedbackShot(file: File, userId: string): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("請選擇圖片檔");
  if (!isSupabaseConfigured) return blobToDataUrl(await compress(file, 720, 0.7));
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("尚未連線");
  if (isOffline()) throw new Error("現在沒有網路，連上之後再附截圖。");
  const blob = await compress(file, 1600, 0.8);
  const path = `feedback/${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await client.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error("截圖上傳失敗，請再試一次");
  return `sb:${path}`;
}

/* ───────── 顯示 ───────── */

const cache = new Map<string, { url: string; expires: number }>();
const pending = new Map<string, Promise<string | null>>();

/**
 * 照片串一次出現 20 張：把同一瞬間要的簽名網址合成一次 createSignedUrls（20 個請求 → 1 個）。
 */
let batch: { path: string; resolve: (u: string | null) => void }[] = [];
let batchTimer: ReturnType<typeof setTimeout> | null = null;

async function flushBatch() {
  const jobs = batch;
  batch = [];
  batchTimer = null;
  const client = getSupabaseBrowserClient();
  if (!client) return jobs.forEach((j) => j.resolve(null));
  const paths = [...new Set(jobs.map((j) => j.path))];
  const got = new Map<string, string>();
  try {
    const { data, error } = await client.storage.from(BUCKET).createSignedUrls(paths, 3600);
    if (!error && data) for (const d of data) if (d.path && d.signedUrl && !d.error) got.set(d.path, d.signedUrl);
  } catch {
    /* 網路錯誤：這批都當作拿不到，下次再試 */
  }
  for (const [path, url] of got) cache.set(path, { url, expires: Date.now() + 50 * 60_000 });
  for (const j of jobs) j.resolve(got.get(j.path) ?? null);
}

async function signedUrl(path: string): Promise<string | null> {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return hit.url;
  const inflight = pending.get(path);
  if (inflight) return inflight;
  const p = new Promise<string | null>((resolve) => {
    batch.push({ path, resolve });
    if (!batchTimer) batchTimer = setTimeout(() => void flushBatch(), 16);
  });
  pending.set(path, p);
  try {
    return await p;
  } finally {
    pending.delete(path);
  }
}

/** pending: 參照 → 這台裝置上的 object URL；已經上傳了就改拿簽名網址 */
async function pendingUrl(ref: string): Promise<string | null> {
  const got = await readPendingPhoto(ref);
  if (!got) return null;
  return "url" in got ? got.url : signedUrl(got.uploaded.slice(3));
}

/** 照片參照 → 可以放進 <img src> 的網址（載入中回傳 null） */
export function usePhotoUrl(ref: string | null | undefined): string | null {
  const kind = !ref ? null : ref.startsWith("sb:") ? "sb" : isPendingRef(ref) ? "pending" : "direct";
  // 這台裝置剛拍的（離線照片、或剛從離線照片上傳完）：直接用手上的檔案，不用等網路
  const local = ref && kind !== "direct" ? localPhotoUrl(ref) : null;
  // 記住網址是哪一張的：換照片（例如限時動態翻下一張）時不能先閃出上一張
  const [got, setGot] = useState<{ ref: string; url: string | null } | null>(() =>
    ref && kind === "sb" ? { ref, url: cache.get(ref.slice(3))?.url ?? null } : null,
  );
  useEffect(() => {
    if (!ref || kind === "direct" || !kind || local) return;
    let alive = true;
    void (kind === "sb" ? signedUrl(ref.slice(3)) : pendingUrl(ref)).then((u) => {
      if (alive) setGot({ ref, url: u });
    });
    return () => {
      alive = false;
    };
  }, [ref, kind, local]);
  if (!ref || !kind) return null;
  if (kind === "direct") return ref;
  if (local) return local;
  if (got?.ref === ref) return got.url;
  if (kind === "pending") return null;
  const hit = cache.get(ref.slice(3));
  return hit && hit.expires > Date.now() ? hit.url : null;
}

/** 刪除正式模式的照片檔（示範模式不需要） */
export async function removePhoto(ref: string | null | undefined): Promise<void> {
  // 還沒上傳的離線照片：刪掉手機上的檔案就好
  if (ref && isPendingRef(ref)) return deletePendingPhoto(ref);
  if (!ref?.startsWith("sb:")) return;
  const client = getSupabaseBrowserClient();
  await client?.storage.from(BUCKET).remove([ref.slice(3)]);
}
