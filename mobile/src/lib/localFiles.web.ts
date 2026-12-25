/**
 * 網頁版的本機檔案（localFiles.ts 的同名介面）：瀏覽器沒有可以隨意寫的檔案系統，
 * 照片一律存成 data:image/jpeg;base64,… 網址——放得進離線佇列的索引（MMKV → localStorage），
 * 重新整理頁面後也還在、expo-image 可以直接顯示、上傳時 fetch 回位元組。
 * 照片在拍下時已經壓成正方形 JPEG（約 300–500KB），上傳成功一小時後索引就清掉，不會一直佔空間。
 */

export async function readBytes(uri: string): Promise<ArrayBuffer> {
  const res = await fetch(uri);
  return res.arrayBuffer();
}

export function fileExists(uri: string): boolean {
  return /^(data|https?):/.test(uri);
}

export function deleteFile(_uri: string): void {
  /* data: 網址跟著索引一起刪掉，沒有檔案要清 */
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error("read failed"));
    r.readAsDataURL(blob);
  });
}

/** blob:／data:／http 照片 → data: 網址（重新整理後還在） */
export async function persistFile(localUri: string, _folder: string, _name: string): Promise<string> {
  if (localUri.startsWith("data:")) return localUri;
  const blob = await (await fetch(localUri)).blob();
  return toDataUrl(blob);
}
