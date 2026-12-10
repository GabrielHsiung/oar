/**
 * 把 App 的資料送到桌面小工具（Android＋iOS）。
 *
 * - App 裡：<WidgetSync />（app/_layout.tsx，在 DataProvider 裡）訂閱 state，變動後 1.5 秒（debounce）
 *   算一次 WidgetData；內容沒變就不寫。App 到背景時立刻再寫一次（時間、計時是最新的）。
 * - 最新朋友照片換了才下載＋縮小（480px、JPEG 0.75）存進 App 資料夾；Android 沒有放「朋友的瞬間」時不下載。
 * - Android 背景：小工具每 30 分鐘的 WIDGET_UPDATE（headless JS，taskHandler.tsx）呼叫 refreshInBackground()，
 *   資料超過 25 分鐘就用 Supabase 重讀（同一套 loadTables＋selectors，封鎖／私人任務照樣過濾）。
 * - iOS：寫進 App Group 的 UserDefaults，再請 WidgetKit 重新畫（ExtensionStorage，Android 上是空操作）。
 */
import { AppState, Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { setUserTimeZone } from "@paipai/core/dates";
import { emptyState, loadTables } from "@paipai/core/store/supabase-backend";
import type { PrototypeState } from "@paipai/core/types";
import { resolvePhotoUri } from "@/lib/photos";
import { supabase } from "@/lib/supabase";
import { serverClock } from "@/data/clock";
import { ExtensionStorage } from "@bacons/apple-targets";
import { getWidgetInfo, requestWidgetUpdate } from "react-native-android-widget";
import { friendWidget } from "./android/FriendWidget";
import { todayWidget } from "./android/TodayWidget";
import { buildWidgetData, signedOutData, type WidgetData, type WidgetFriend } from "./data";
import { APP_GROUP, IOS_KEYS, pruneWidgetImages, readWidgetData, readWidgetImage, setWidgetImage, widgetDir, writeWidgetData } from "./storage";

export const WIDGET_NAMES = { friend: "PaipaiFriend", today: "PaipaiToday" } as const;

const IMAGE_MAX = 480;
/** 背景重讀的最短間隔 */
const STALE_MS = 25 * 60_000;

/* ───────── 平台 ───────── */

async function androidWidgetCount(name: string): Promise<number> {
  if (Platform.OS !== "android") return 0;
  try {
    return (await getWidgetInfo(name)).length;
  } catch {
    return 0;
  }
}

async function drawAndroid(data: WidgetData, image: string | null) {
  if (Platform.OS !== "android") return;
  try {
    await requestWidgetUpdate({ widgetName: WIDGET_NAMES.friend, renderWidget: (info) => friendWidget({ data, image, width: info.width, height: info.height }) });
    await requestWidgetUpdate({ widgetName: WIDGET_NAMES.today, renderWidget: (info) => todayWidget({ data, width: info.width, height: info.height }) });
  } catch {
    /* 小工具畫不出來不影響 App */
  }
}

function writeIOS(json: string, imageBase64: string | null | undefined) {
  if (Platform.OS !== "ios") return;
  try {
    const group = new ExtensionStorage(APP_GROUP);
    group.set(IOS_KEYS.data, json);
    if (imageBase64 !== undefined) group.set(IOS_KEYS.image, imageBase64 ?? undefined);
    ExtensionStorage.reloadWidget();
  } catch {
    /* 還沒有擴充（沒有 Apple 帳號時）：略過 */
  }
}

/* ───────── 縮圖 ───────── */

/**
 * 確保朋友照片的縮圖是最新的。回傳 file://（Android 小工具用）與 base64（iOS，只有換照片時才有）。
 * 拿不到（離線、簽名網址失敗）時保留上一張縮圖的 null：小工具顯示相機圖示，下次再試。
 */
async function ensureImage(friend: WidgetFriend | null, needBase64: boolean): Promise<{ uri: string | null; base64?: string | null }> {
  if (!friend) {
    setWidgetImage(null, null);
    pruneWidgetImages(null);
    return { uri: null, base64: null };
  }
  const have = readWidgetImage();
  if (have && have.ref === friend.photoRef) return { uri: have.uri };

  let tmp: File | null = null;
  try {
    let src = await resolvePhotoUri(friend.photoRef);
    if (!src) return { uri: null };
    if (!src.startsWith("file:")) {
      tmp = new File(Paths.cache, `widget-dl-${Date.now()}.jpg`);
      const got = await File.downloadFileAsync(src, tmp, { idempotent: true });
      src = got.uri;
    }
    const img = await ImageManipulator.manipulate(src).resize({ width: IMAGE_MAX }).renderAsync();
    const saved = await img.saveAsync({ compress: 0.75, format: SaveFormat.JPEG, base64: needBase64 });
    const safeId = friend.postId.replace(/[^a-zA-Z0-9_-]/g, "");
    const dest = new File(widgetDir(), `friend-${safeId}.jpg`);
    if (dest.exists) dest.delete();
    const out = new File(saved.uri);
    await out.copy(dest);
    try {
      out.delete();
    } catch {
      /* cache 裡的暫存檔，系統會清 */
    }
    setWidgetImage(dest.uri, friend.photoRef);
    pruneWidgetImages(dest.uri);
    return { uri: dest.uri, base64: needBase64 ? (saved.base64 ?? null) : undefined };
  } catch {
    return { uri: null };
  } finally {
    try {
      if (tmp?.exists) tmp.delete();
    } catch {
      /* ignore */
    }
  }
}

/* ───────── 發佈 ───────── */

let lastSig: string | null = null;
let chain: Promise<void> = Promise.resolve();

/** 比較用：不含 updatedAt（只有時間變了不算變） */
const signature = (d: WidgetData) => JSON.stringify({ ...d, updatedAt: 0 });

/**
 * 寫入＋重畫（同一時間只跑一個，依序執行）。
 * @param force 內容沒變也重畫（App 到背景、小工具定時更新：讓「3 分鐘前」與計時是新的）
 */
export function publishWidgets(data: WidgetData, force = false): Promise<void> {
  const run = async () => {
    const sig = signature(data);
    if (!force && sig === lastSig) return;
    const ios = Platform.OS === "ios";
    // 沒有朋友照片（登出、被封鎖、換帳號）→ 一律刪掉縮圖；有的話只在真的會顯示時才下載
    const wantsImage = !data.friend || ios || (await androidWidgetCount(WIDGET_NAMES.friend)) > 0;
    const image = wantsImage ? await ensureImage(data.friend, ios) : { uri: cachedImageFor(data) };
    const json = JSON.stringify(data);
    writeWidgetData(json);
    // 縮圖拿不到（離線）：不記簽名，下次資料一動就再試
    lastSig = data.friend && wantsImage && !image.uri ? null : sig;
    await drawAndroid(data, image.uri);
    writeIOS(json, image.base64);
  };
  chain = chain.then(run, run);
  return chain;
}

/** 從 App 的 state 發佈（WidgetSync 用） */
export function publishFromState(state: PrototypeState | null, signedIn: boolean, clockOffsetMs: number, force = false) {
  if (!signedIn) return publishWidgets(signedOutData(), force);
  if (!state || !state.currentUserId) return Promise.resolve();
  return publishWidgets(buildWidgetData(state, Date.now(), clockOffsetMs), force);
}

/** 存著的縮圖剛好是這份資料的朋友照片嗎 */
function cachedImageFor(data: WidgetData | null): string | null {
  const img = readWidgetImage();
  return img && data?.friend && img.ref === data.friend.photoRef ? img.uri : null;
}

/** 剛放上「朋友的瞬間」、之前沒下載縮圖（那時桌面沒有這個小工具）→ 用存著的資料補下載 */
export async function fillMissingImage(): Promise<void> {
  const data = readWidgetData();
  if (data?.signedIn && data.friend && !cachedImageFor(data)) await publishWidgets(data, true);
}

/** 小工具畫面（headless 的 WIDGET_ADDED／RESIZED／UPDATE 用）：只讀存著的資料，不碰網路 */
export function renderCached(widgetName: string, width: number, height: number) {
  const data = readWidgetData();
  if (widgetName === WIDGET_NAMES.friend) return friendWidget({ data, image: cachedImageFor(data), width, height });
  return todayWidget({ data, width, height });
}

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

/**
 * Android 背景（小工具定時更新）：App 不在前景、資料舊了 → 用 Supabase 重讀一次再畫。
 * 回傳 true＝有重讀。失敗（離線、token 過期）就維持舊資料。
 */
export async function refreshInBackground(): Promise<boolean> {
  const cached = readWidgetData();
  if (AppState.currentState === "active") return false; // App 開著：WidgetSync 會處理
  if (cached && Date.now() - cached.updatedAt < STALE_MS) return false;
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid) {
      await publishWidgets(signedOutData(), true);
      return true;
    }
    const partial = await withTimeout(loadTables(supabase, null), 25_000);
    const state: PrototypeState = { ...emptyState(uid), ...partial, currentUserId: uid };
    setUserTimeZone(state.profiles.find((p) => p.id === uid)?.timezone ?? null);
    await publishWidgets(buildWidgetData(state, Date.now(), serverClock.offsetMs ?? 0), true);
    return true;
  } catch {
    return false;
  }
}
