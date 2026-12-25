import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/**
 * 拍好的照片 → 置中正方形、長邊最多 1440、JPEG 0.8（docs/RN-UX.md §5.1、§8；約 300–500KB）。
 * 回傳本機 file:// 網址；之後交給 savePendingPhoto 進 outbox。
 */
export const SNAP_MAX = 1440;

export async function squareJpeg(uri: string, hintW: number, hintH: number): Promise<{ uri: string; width: number; height: number }> {
  // 用「實際解碼出來」的寬高裁切，不信呼叫端給的數字：網頁相機回報的是鏡頭的橫向尺寸（直拿手機時實際畫面是直的），
  // 相簿照片的寬高也可能沒算進 EXIF 旋轉 → 寬高對調時會裁歪、看起來像轉了 90 度
  const decoded = await ImageManipulator.manipulate(uri).renderAsync();
  const width = decoded.width || hintW;
  const height = decoded.height || hintH;
  const side = Math.floor(Math.min(width, height));
  let ctx = ImageManipulator.manipulate(uri);
  if (width !== height && side > 0) {
    ctx = ctx.crop({ originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side });
  }
  const out = Math.min(SNAP_MAX, side || SNAP_MAX);
  if (side > out) ctx = ctx.resize({ width: out, height: out });
  const img = await ctx.renderAsync();
  const saved = await img.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}
