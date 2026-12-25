/**
 * 頭像、意見回饋截圖：選照片 → 壓縮 → 直接上傳 Storage（photos bucket，和網頁 src/lib/photos.ts 同一組路徑）。
 * - 頭像：`avatars/{uid}/{uuid}.jpg`（正方形 512、JPEG 0.85）→ 回傳 `sb:` 參照，交給 actions.updateProfile({ avatarPhoto })
 * - 截圖：`feedback/{uid}/{uuid}.jpg`（長邊 1600、JPEG 0.8；只有自己和後台看得到）
 * 這兩種需要網路（不進離線佇列）：離線時回傳友善的錯誤。
 */
import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import NetInfo from "@react-native-community/netinfo";
import { supabase } from "@/lib/supabase";
import { tr } from "@/i18n";

const BUCKET = "photos";

export type PickResult = { ok: true; uri: string; width: number; height: number } | { ok: false; cancelled?: boolean; error?: string };

/** 從相簿選一張（頭像：裁成正方形） */
export async function pickImage(square: boolean): Promise<PickResult> {
  try {
    // Android：系統照片挑選器不需要權限（App 也沒宣告儲存權限，見 app.config.ts），直接打開
    if (Platform.OS === "ios") {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted && perm.accessPrivileges !== "limited") {
        return { ok: false, error: tr("settings.paipaiDoesntHavePhotoAccess") };
      }
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: square,
      aspect: square ? [1, 1] : undefined,
      quality: 1,
    });
    if (r.canceled || !r.assets?.[0]) return { ok: false, cancelled: true };
    const a = r.assets[0];
    return { ok: true, uri: a.uri, width: a.width, height: a.height };
  } catch {
    return { ok: false, error: tr("settings.couldntOpenYourLibraryGive") };
  }
}

/** 正方形置中裁切＋縮到 side */
async function squareJpeg(uri: string, hintW: number, hintH: number, side: number, quality: number) {
  // 用實際解碼的寬高（相簿回報的寬高可能沒算 EXIF 旋轉，對調時會裁歪）
  const decoded = await ImageManipulator.manipulate(uri).renderAsync();
  const width = decoded.width || hintW;
  const height = decoded.height || hintH;
  const s = Math.floor(Math.min(width, height));
  let ctx = ImageManipulator.manipulate(uri);
  if (width && height && width !== height) {
    ctx = ctx.crop({ originX: Math.floor((width - s) / 2), originY: Math.floor((height - s) / 2), width: s, height: s });
  }
  if (!s || s > side) ctx = ctx.resize({ width: side, height: side });
  const img = await ctx.renderAsync();
  return img.saveAsync({ compress: quality, format: SaveFormat.JPEG });
}

/** 長邊縮到 max */
async function fitJpeg(uri: string, width: number, height: number, max: number, quality: number) {
  let ctx = ImageManipulator.manipulate(uri);
  const long = Math.max(width, height);
  if (long > max) ctx = ctx.resize(width >= height ? { width: max } : { height: max });
  const img = await ctx.renderAsync();
  return img.saveAsync({ compress: quality, format: SaveFormat.JPEG });
}

async function online(): Promise<boolean> {
  try {
    const s = await NetInfo.fetch();
    return s.isConnected !== false;
  } catch {
    return true;
  }
}

async function upload(path: string, fileUri: string): Promise<void> {
  const bytes = await new File(fileUri).arrayBuffer();
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
}

export async function uploadAvatar(picked: { uri: string; width: number; height: number }, userId: string): Promise<string> {
  if (!(await online())) throw new Error(tr("settings.noInternetRightNowChange"));
  let out: { uri: string };
  try {
    out = await squareJpeg(picked.uri, picked.width, picked.height, 512, 0.85);
  } catch {
    throw new Error(tr("settings.couldntProcessThisPhotoTry"));
  }
  const path = `avatars/${userId}/${randomUUID()}.jpg`;
  try {
    await upload(path, out.uri);
  } catch {
    throw new Error(tr("settings.theAvatarDidntUploadPlease"));
  }
  return `sb:${path}`;
}

export async function uploadFeedbackShot(picked: { uri: string; width: number; height: number }, userId: string): Promise<string> {
  if (!(await online())) throw new Error(tr("settings.noInternetRightNowAttach"));
  let out: { uri: string };
  try {
    out = await fitJpeg(picked.uri, picked.width, picked.height, 1600, 0.8);
  } catch {
    throw new Error(tr("settings.couldntProcessThisImageTry"));
  }
  const path = `feedback/${userId}/${randomUUID()}.jpg`;
  try {
    await upload(path, out.uri);
  } catch {
    throw new Error(tr("settings.theScreenshotDidntUploadPlease"));
  }
  return `sb:${path}`;
}

/** 換掉／移除頭像後，舊檔案順手刪掉（失敗不影響） */
export async function removeStoredPhoto(ref: string | null | undefined): Promise<void> {
  if (!ref?.startsWith("sb:")) return;
  await supabase.storage
    .from(BUCKET)
    .remove([ref.slice(3)])
    .catch(() => undefined);
}
