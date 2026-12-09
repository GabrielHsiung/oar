/**
 * 動效 token（docs/RN-UX.md §3.1）。全 App 的動畫時間、曲線、彈簧只從這裡拿。
 * 規則：Reanimated（UI 執行緒）；useReducedMotion() 為真時 spring 一律改 withTiming(160ms)，見 springOrTiming。
 */
import { Easing, withSpring, withTiming, type WithSpringConfig } from "react-native-reanimated";

export const dur = {
  instant: 100,
  fast: 160,
  base: 240,
  slow: 360,
  celebrate: 1200,
} as const;

export const ease = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  exit: Easing.bezier(0.3, 0, 1, 1),
} as const;

export const spring = {
  /** 所有按壓縮放（scale 0.96；快門 0.9） */
  press: { damping: 18, stiffness: 420, mass: 0.6 },
  /** 轉盤吸附、分段指示條、膠囊展開 */
  snappy: { damping: 22, stiffness: 300, mass: 0.8 },
  /** Sheet、卡片位移、下滑關閉回彈 */
  gentle: { damping: 20, stiffness: 180, mass: 1 },
  /** 表情彈出、拍立得掉落、愛心爆開、徽章 */
  bouncy: { damping: 11, stiffness: 240, mass: 0.7 },
  /** 跟手關閉（記得帶 velocity: 手勢速度） */
  dismiss: { damping: 26, stiffness: 260, mass: 1 },
} as const satisfies Record<string, WithSpringConfig>;

/** 減少動態時改成短淡入（worklet 也能用） */
export function springOrTiming(to: number, config: WithSpringConfig, reduce: boolean) {
  "worklet";
  return reduce ? withTiming(to, { duration: dur.fast }) : withSpring(to, config);
}
