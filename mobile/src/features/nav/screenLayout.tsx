import type { ReactNode } from "react";
import { LayoutAnimationConfig } from "react-native-reanimated";

/**
 * 每個導覽畫面外面包一層：畫面被關掉（返回）時，裡面元件的 Reanimated `exiting` 動畫不要跑。
 * 不包的話，返回時正在離開的那頁有 exiting 的文字（鼓勵小語、離線提示…）會被 Reanimated 留在最上層淡出，
 * 疊在上一頁上面「殘留」一下才消失（實機回報）。進場動畫照常。
 */
export function screenLayout({ children }: { children: ReactNode }) {
  return <LayoutAnimationConfig skipExiting>{children}</LayoutAnimationConfig>;
}

/**
 * 推進來的頁面用的轉場：Android 用 iOS 風格的推入（新頁從右邊滑入、舊頁往左退 30%，200ms，全程不透明、
 * 沒有淡入淡出——淡入淡出時兩頁的文字會疊在一起）；iOS 本來就是原生推入。
 */
export const PUSH_ANIMATION = "ios_from_right" as const;
