/**
 * 觸覺回饋（語意化）：元件只說「這是什麼時刻」，不管平台怎麼震。
 *
 * - 原生 App（Capacitor）：用 @capacitor/haptics（iOS Taptic Engine／Android 震動馬達）
 *   selection → selectionChanged、light/medium → impact、success/warning → notification
 * - Android 網頁：navigator.vibrate 很短的一下（只在觸控裝置；桌面瀏覽器不震）
 * - 其他（iOS Safari、桌面）：什麼都不做
 *
 * 全部同步呼叫、不用 await，失敗也不會丟錯。同一種回饋有節流，連續觸發不會變成一直嗡嗡叫。
 *
 * 什麼時候用（像原生 App 一樣，不要每個按鈕都震）：
 * - selection()：轉盤／滑動選擇停到新的一格、照片切換（出發↔抵達）、下拉更新到達門檻
 * - light()：愛心、表情回應、打勾、開關、敲一下以外的小互動
 * - medium()：按下快門、長按跳出選單
 * - success()：出發、抵達、打卡完成、番茄鐘結束
 * - warning()：要刪除、無法完成的操作
 */

import { isNativeApp } from "./native";

type Kind = "selection" | "light" | "medium" | "heavy" | "success" | "warning";

/** 同一種回饋最短間隔（毫秒） */
const MIN_GAP: Record<Kind, number> = {
  selection: 35,
  light: 60,
  medium: 90,
  heavy: 120,
  success: 400,
  warning: 400,
};

/** Android 網頁的備援震動長度（毫秒；越短越像「喀」一下） */
const WEB_PATTERN: Record<Kind, number | number[]> = {
  selection: 4,
  light: 8,
  medium: 14,
  heavy: 22,
  success: [12, 60, 18],
  warning: [20, 50, 20],
};

const last: Partial<Record<Kind, number>> = {};

type HapticsModule = typeof import("@capacitor/haptics");
let mod: Promise<HapticsModule | null> | null = null;
function native(): Promise<HapticsModule | null> {
  // 第一次用到才載入，之後共用同一份（不會每次都等動態 import）
  mod ??= import("@capacitor/haptics").catch(() => null);
  return mod;
}

let coarse: boolean | null = null;
function webCanVibrate(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
  // 桌面 Chrome 也有 vibrate，但沒有馬達；只在觸控為主的裝置上呼叫
  coarse ??= typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;
  return coarse;
}

function reducedHaptics(): boolean {
  // 「減少動態效果」的人通常也不想被一直震；只保留結果類（成功／警告）
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

function fire(kind: Kind) {
  if (typeof window === "undefined") return;
  const now = performance.now();
  if (now - (last[kind] ?? -Infinity) < MIN_GAP[kind]) return;
  last[kind] = now;
  if (kind !== "success" && kind !== "warning" && reducedHaptics()) return;

  if (isNativeApp()) {
    void native().then(async (m) => {
      if (!m) return;
      const { Haptics, ImpactStyle, NotificationType } = m;
      try {
        if (kind === "selection") {
          // iOS 的 selectionChanged 要先 start；Android 沒差
          await Haptics.selectionStart();
          await Haptics.selectionChanged();
          await Haptics.selectionEnd();
        } else if (kind === "success") await Haptics.notification({ type: NotificationType.Success });
        else if (kind === "warning") await Haptics.notification({ type: NotificationType.Warning });
        else {
          const style = kind === "light" ? ImpactStyle.Light : kind === "medium" ? ImpactStyle.Medium : ImpactStyle.Heavy;
          await Haptics.impact({ style });
        }
      } catch {
        // 裝置不支援：略過
      }
    });
    return;
  }

  if (webCanVibrate()) {
    try {
      navigator.vibrate(WEB_PATTERN[kind]);
    } catch {
      // 某些瀏覽器在沒有使用者互動時會拒絕：略過
    }
  }
}

export const haptics = {
  /** 選擇改變的「喀」：轉盤停在新的一格、切換照片 */
  selection: () => fire("selection"),
  /** 輕觸：愛心、回應、打勾、開關 */
  light: () => fire("light"),
  /** 中等：快門、長按 */
  medium: () => fire("medium"),
  /** 重：很少用（大型確認） */
  heavy: () => fire("heavy"),
  /** 成功：出發、抵達、打卡完成 */
  success: () => fire("success"),
  /** 警告：刪除確認、做不到 */
  warning: () => fire("warning"),
};
