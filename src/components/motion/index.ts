/**
 * 動畫積木（motion agent）。全部尊重「減少動態效果」。
 * - <PageTransition>：(app)/layout 已掛好，頁面不用管
 * - <CelebrationLayer>：(app)/layout 已掛好；觸發用 lib/celebrate.ts 的 celebrate("small" | "big", "訊息")
 * - <CountUp value={59} suffix="%" />：數字滾動
 * - <Stagger>／stagger(i)／className="anim-in"：依序浮現
 */
export { CelebrationLayer } from "./CelebrationLayer";
export { CountUp } from "./CountUp";
export { PageTransition } from "./PageTransition";
export { Stagger, stagger } from "./Stagger";
