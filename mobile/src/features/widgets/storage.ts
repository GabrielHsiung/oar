/**
 * 小工具的共用儲存。
 *
 * Android：小工具由同一個 App 程序裡的 headless JS 畫（react-native-android-widget），所以直接讀
 *   - MMKV `paipai-widget` 的 `data`（WidgetData JSON）與 `image`（縮圖的 file:// 路徑）
 *   - 縮圖檔：`Paths.document/widget/friend-<postId>.jpg`（約 480px、JPEG 0.75，只留最新一張）
 *   這個 MMKV 和主要的 `paipai` 分開：登出時 auth.tsx 會 clearAll 主 MMKV，小工具改由 sync.ts 寫成「已登出」。
 *
 * iOS：WidgetKit 擴充是另一個程序，只能讀 App Group（group.app.paipai.social）的 UserDefaults：
 *   - `widget.data`（同一份 JSON 字串）、`widget.image`（縮圖 base64，約 30–60KB）
 *   由 @bacons/apple-targets 的 ExtensionStorage 寫入（Android 上是空操作）。
 */
import { Directory, File, Paths } from "expo-file-system";
import { createMMKV } from "react-native-mmkv";
import type { WidgetData } from "./data";

export const widgetStorage = createMMKV({ id: "paipai-widget" });

export const APP_GROUP = "group.app.paipai.social";
export const IOS_KEYS = { data: "widget.data", image: "widget.image" } as const;

export function readWidgetData(): WidgetData | null {
  try {
    const raw = widgetStorage.getString("data");
    return raw ? (JSON.parse(raw) as WidgetData) : null;
  } catch {
    return null;
  }
}

export function writeWidgetData(json: string) {
  try {
    widgetStorage.set("data", json);
  } catch {
    /* 存不了：小工具維持上一次的樣子 */
  }
}

/** 目前縮圖（file://）與它是哪張照片的（photoRef） */
export function readWidgetImage(): { uri: string; ref: string } | null {
  const uri = widgetStorage.getString("image");
  const ref = widgetStorage.getString("imageRef");
  if (!uri || !ref) return null;
  try {
    if (!new File(uri).exists) return null;
  } catch {
    return null;
  }
  return { uri, ref };
}

export function widgetDir(): Directory {
  const dir = new Directory(Paths.document, "widget");
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

export function setWidgetImage(uri: string | null, ref: string | null) {
  try {
    if (uri && ref) {
      widgetStorage.set("image", uri);
      widgetStorage.set("imageRef", ref);
    } else {
      widgetStorage.remove("image");
      widgetStorage.remove("imageRef");
    }
  } catch {
    /* ignore */
  }
}

/** 刪掉縮圖資料夾裡除了 keep 以外的檔案 */
export function pruneWidgetImages(keep: string | null) {
  try {
    for (const entry of widgetDir().list()) {
      if (entry instanceof File && entry.uri !== keep) entry.delete();
    }
  } catch {
    /* ignore */
  }
}
