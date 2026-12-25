import { Directory, File, Paths } from "expo-file-system";

/**
 * 本機檔案的小介面（照片離線佇列、頭像／截圖上傳用）。
 * 原生：expo-file-system（documentDirectory 裡的檔案）；網頁版在 localFiles.web.ts（data: 網址，沒有檔案系統）。
 */

/** 讀成位元組（上傳 Storage 用） */
export async function readBytes(uri: string): Promise<ArrayBuffer> {
  return new File(uri).arrayBuffer();
}

export function fileExists(uri: string): boolean {
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

export function deleteFile(uri: string): void {
  const f = new File(uri);
  if (f.exists) f.delete();
}

/** 把暫存的照片（cache 裡的 file://）複製到 documentDirectory/{folder}/{name}，回傳新的 URI（關掉 App 也還在） */
export async function persistFile(localUri: string, folder: string, name: string): Promise<string> {
  const dir = new Directory(Paths.document, folder);
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  const dest = new File(dir, name);
  await new File(localUri).copy(dest);
  return dest.uri;
}
