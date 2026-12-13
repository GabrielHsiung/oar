import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TAB_BAR_HEIGHT } from "@/features/nav/TabBar";

/**
 * 快門頁的固定版面（docs/RN-UX.md §5.1）：所有高度在第一次 render 前就用螢幕尺寸算好，
 * 任何狀態（待機／預覽／文字模式／計時中）都不改變方框與快門的位置。頁面不捲動。
 */
export const TOP = 48;
export const DIAL = 44;
/** 快門列：模式標籤 22＋間距 6＋快門 84＋上下各留一點（之前 104 會讓快門下緣壓到分頁列） */
export const SHUTTER_ROW = 120;
/** （舊）「大家的瞬間」把手的高度；2026-12-10 動態改成分頁後拿掉了，保留常數給舊程式 */
export const HANDLE = 0;
export const FRAME_RADIUS = 36;

export function useCameraLayout(measuredHeight?: number | null) {
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const width = win.width;
  const height = measuredHeight ?? win.height;
  const compact = height < 700;
  /** 房間泡泡列（要拍給哪個旅程） */
  const friendsH = compact ? 66 : 86;
  const bottomBar = TAB_BAR_HEIGHT + insets.bottom;
  /** 方框區（flex 區）的高度：扣掉其他固定列 */
  const frameArea = height - insets.top - TOP - friendsH - DIAL - SHUTTER_ROW - bottomBar;
  const frame = Math.round(Math.max(200, Math.min(width - 24, frameArea - 12)));
  /** 方框下緣到螢幕底的距離（鍵盤彈出時，一句話膠囊要上移多少的基準） */
  const belowFrame = (frameArea - frame) / 2 + DIAL + SHUTTER_ROW + bottomBar;
  return { insets, width, height, compact, friendsH, frameArea, frame, bottomBar, belowFrame };
}
export type CameraLayout = ReturnType<typeof useCameraLayout>;
