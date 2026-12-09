import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/** 從相簿選一張封面（橫的，長邊 1440、JPEG 0.8）；取消回 null */
export async function pickCoverPhoto(): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [2, 1], quality: 0.9 }).catch(() => null);
  const a = res && !res.canceled ? res.assets[0] : null;
  if (!a) return null;
  try {
    let ctx = ImageManipulator.manipulate(a.uri);
    if (a.width > 1440) ctx = ctx.resize({ width: 1440 });
    const img = await (await ctx.renderAsync()).saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    return img.uri;
  } catch {
    return a.uri;
  }
}
