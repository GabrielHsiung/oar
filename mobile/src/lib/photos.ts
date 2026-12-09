import { useEffect, useState } from "react";
import { supabase } from "./supabase";

/**
 * 照片參照 → 可以顯示的網址（和網頁版 src/lib/photos.ts 同一套規則）：
 * - `sb:{path}`：Supabase Storage 私人 bucket `photos`，拿 1 小時的簽名網址
 * - `pending:{uuid}`：別台裝置還沒上傳的離線照片 → 這台看不到（null）
 * - 其他（https、data:）：直接用
 *
 * 同一瞬間要的簽名網址合成一次 createSignedUrls（一面牆 20 張 → 1 個請求）。
 * expo-image 用「路徑」當 cacheKey，簽名網址換了也不會重新下載。
 */
const BUCKET = "photos";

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

export interface PhotoSource {
  uri: string;
  /** 給 expo-image 的快取鍵（不含簽名參數） */
  cacheKey: string;
}

function cachedSource(ref: string): PhotoSource | null {
  if (ref.startsWith("sb:")) {
    const hit = cache.get(ref.slice(3));
    return hit && hit.expires > Date.now() ? { uri: hit.url, cacheKey: ref } : null;
  }
  if (ref.startsWith("pending:")) return null;
  return { uri: ref, cacheKey: ref.length > 200 ? ref.slice(0, 64) + ref.length : ref };
}

/** 照片參照 → expo-image 的 source（還在拿網址時回傳 null，畫面顯示佔位色塊） */
export function usePhotoSource(ref: string | null | undefined): PhotoSource | null {
  const [got, setGot] = useState<{ ref: string; src: PhotoSource | null } | null>(() => (ref ? { ref, src: cachedSource(ref) } : null));
  useEffect(() => {
    if (!ref || !ref.startsWith("sb:")) return;
    if (cachedSource(ref)) return;
    let alive = true;
    void signedUrl(ref.slice(3)).then((url) => {
      if (alive) setGot({ ref, src: url ? { uri: url, cacheKey: ref } : null });
    });
    return () => {
      alive = false;
    };
  }, [ref]);
  if (!ref) return null;
  const now = cachedSource(ref);
  if (now) return now;
  return got?.ref === ref ? got.src : null;
}
