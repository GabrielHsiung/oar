"use no memo";
/**
 * Android 小工具的 headless JS 處理（react-native-android-widget）。在 mobile/index.ts 註冊。
 *
 * - WIDGET_ADDED／WIDGET_RESIZED：用存著的資料立刻畫（新尺寸、新放上去）。
 * - WIDGET_UPDATE（每 30 分鐘，系統排程）：先用存著的資料重畫（「3 分鐘前」、跨日的狀態會更新），
 *   資料舊了（> 25 分鐘）且 App 不在前景 → 背景重讀 Supabase 再畫一次（sync.refreshInBackground）。
 * - 點擊都是 OPEN_URI（深連結，由系統直接開 App），不會進到這裡。
 */
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { fillMissingImage, refreshInBackground, renderCached, WIDGET_NAMES } from "../sync";

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === "WIDGET_DELETED" || widgetAction === "WIDGET_CLICK") return;
  try {
    renderWidget(renderCached(widgetInfo.widgetName, widgetInfo.width, widgetInfo.height));
  } catch {
    /* 畫不出來就維持上一次的畫面 */
  }
  if (widgetAction === "WIDGET_UPDATE" || widgetAction === "WIDGET_ADDED") {
    // 重讀成功時 publishWidgets 會用 requestWidgetUpdate 重畫所有小工具
    const refreshed = await refreshInBackground();
    if (!refreshed && widgetInfo.widgetName === WIDGET_NAMES.friend) await fillMissingImage();
  }
}
