"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 數字跳動：進場時從 0（或 from）滾到 value；value 改變時從目前數字滾到新值。
 *   <CountUp value={59} suffix="%" />
 *   <CountUp value={12.5} decimals={1} suffix=" 小時" />
 * 減少動態效果時直接顯示結果。螢幕閱讀器只會讀到最終數字。
 */
export function CountUp({
  value,
  from = 0,
  duration = 600,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  from?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const [shown, setShown] = useState(from);
  const current = useRef(from);

  useEffect(() => {
    const start = current.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = reduce || start === value ? 1 : Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = start + (value - start) * eased;
      current.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  const fmt = (n: number) =>
    prefix + n.toLocaleString("zh-TW", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

  return (
    <span className={className ? `tabular ${className}` : "tabular"}>
      <span aria-hidden>{fmt(shown)}</span>
      <span className="sr-only">{fmt(value)}</span>
    </span>
  );
}
