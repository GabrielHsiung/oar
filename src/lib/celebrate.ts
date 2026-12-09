"use client";

/**
 * 完成時的小慶祝（煙火）。任何地方呼叫 celebrate()，
 * 由 components/motion/CelebrationLayer.tsx 監聽並播放。
 * - small：今天達標、勾完一項清單
 * - big：船抵達終點、旅程完成
 * 使用者開啟「減少動態效果」時，Layer 會改成只顯示一個小勾勾。
 */
export type CelebrationSize = "small" | "big";
export interface CelebrationDetail {
  size: CelebrationSize;
  /** 畫面上方的一句話，例如「今天的目標完成了！」 */
  message?: string;
  /** big 時訊息下面的一行小字（例如每日一句） */
  sub?: string;
}

const EVENT = "oar:celebrate";

export function celebrate(size: CelebrationSize = "small", message?: string, sub?: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<CelebrationDetail>(EVENT, { detail: { size, message, sub } }));
}

export function onCelebrate(handler: (d: CelebrationDetail) => void): () => void {
  const fn = (e: Event) => handler((e as CustomEvent<CelebrationDetail>).detail);
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
