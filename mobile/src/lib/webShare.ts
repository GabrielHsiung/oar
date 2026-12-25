/**
 * 網頁版分享圖片（docs/APP-WEB.md）：react-native-view-shot 在網頁上回傳 data: 網址，
 * expo-sharing 的網頁版只能分享網址、不能分享檔案，所以這裡直接用 Web Share API（level 2，帶檔案）：
 * - iPhone Safari／主畫面 App：跳出系統分享面板（存到照片、IG 限時動態、LINE…）
 * - 不支援分享檔案的瀏覽器（電腦版 Chrome／Firefox）：直接下載 PNG
 * 只在 Platform.OS === "web" 時呼叫；原生不會用到（沒有 import 任何原生模組）。
 */

export type WebShareResult = "shared" | "cancelled" | "downloaded" | "blocked";

async function toFile(uri: string, name: string, mimeType: string): Promise<File> {
  const blob = await (await fetch(uri)).blob();
  return new File([blob], name, { type: mimeType || blob.type });
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** 準備好的檔案（第一次因為「離點擊太久」被瀏覽器擋下時，留著給下一次點擊直接分享） */
let prepared: { key: string; file: File } | null = null;

export async function shareImageWeb(uri: string, opts: { title?: string; fileName?: string; mimeType?: string; key?: string } = {}): Promise<WebShareResult> {
  const mimeType = opts.mimeType ?? "image/png";
  const name = opts.fileName ?? `paipai-${Date.now()}.${mimeType === "image/jpeg" ? "jpg" : "png"}`;
  const file = await toFile(uri, name, mimeType);
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: opts.title });
      prepared = null;
      return "shared";
    } catch (e) {
      const n = (e as { name?: string })?.name;
      if (n === "AbortError") return "cancelled";
      if (n === "NotAllowedError") {
        // Safari：產生圖片花太久，已經不算「使用者剛點的」→ 先留著，請使用者再按一次
        prepared = { key: opts.key ?? uri, file };
        return "blocked";
      }
      throw e;
    }
  }
  download(file);
  return "downloaded";
}

/** 上一次被擋下的檔案（同一個 key）：在這次點擊裡立刻分享（不用再擷取一次） */
export async function sharePreparedWeb(key: string, title?: string): Promise<WebShareResult | null> {
  if (!prepared || prepared.key !== key) return null;
  const file = prepared.file;
  try {
    await navigator.share({ files: [file], title });
    prepared = null;
    return "shared";
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") return "cancelled";
    prepared = null;
    download(file);
    return "downloaded";
  }
}
