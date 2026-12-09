"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { haptics } from "@/lib/haptics";

/**
 * 橫向轉盤（像 iPhone 的時間轉盤，但躺平）：
 * - 一條可以左右滑的「尺」，中間那格最大最粗，兩邊越遠越小、越淡、往後轉（rotateY）。
 * - 原生捲動＋scroll-snap：手指滑有慣性、停下來會吸到最近的數字；滑過每一格輕震一下。
 * - 桌機：滑鼠拖曳（放開時依速度多滑一段再吸附）、滾輪、方向鍵／PageUp／PageDown／Home／End。
 * - 無障礙：整條是 role="slider"，數字本身 aria-hidden。
 * - 停下來（或用鍵盤）才呼叫 onChange；父層可以夾住數值，轉盤會自己滑回父層給的值。
 */
export function WheelPicker({
  min,
  max,
  step = 1,
  value,
  onChange,
  label,
  unit = "",
  tone = "dark",
  itemWidth = 60,
  className,
}: {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
  /** 給螢幕閱讀器的名稱，例：「專注時間」 */
  label: string;
  /** 例：「分」；用在 aria-valuetext */
  unit?: string;
  /** dark：深色底（專注模式）；light：白色／沙色底 */
  tone?: "dark" | "light";
  itemWidth?: number;
  className?: string;
}) {
  const values = useMemo(() => {
    const out: number[] = [];
    for (let v = min; v <= max + 1e-9; v += step) out.push(Math.round(v * 1000) / 1000);
    return out;
  }, [min, max, step]);
  const indexOf = useCallback(
    (v: number) => {
      let best = 0;
      for (let i = 0; i < values.length; i++) if (Math.abs(values[i] - v) < Math.abs(values[best] - v)) best = i;
      return best;
    },
    [values],
  );

  const scroller = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLDivElement | null)[]>([]);
  const [live, setLive] = useState(() => indexOf(value));
  const liveRef = useRef(live);
  /** 使用者正在操作（手指、滑鼠、滾輪）：滑過格子才震動，也不要被父層的值拉回去 */
  const touching = useRef(false);
  const settleTimer = useRef<number | null>(null);
  /** 滑鼠拖曳（觸控用原生捲動，本來就有慣性） */
  const dragging = useRef(false);
  const drag = useRef({ x: 0, left: 0, lastX: 0, lastT: 0, v: 0, moved: false });
  /** 鍵盤連按時的目標格（平滑捲動還沒到，就以這個為準） */
  const kbTarget = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const [resync, setResync] = useState(0);
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  useEffect(() => {
    onChangeRef.current = onChange;
    valueRef.current = value;
  });

  const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  /** 依目前捲動位置，更新每格的大小／透明度／旋轉（直接改 DOM，不經過 React） */
  const paint = useCallback(() => {
    frame.current = null;
    const el = scroller.current;
    if (!el) return;
    const pos = el.scrollLeft / itemWidth;
    const idx = Math.max(0, Math.min(values.length - 1, Math.round(pos)));
    const lo = Math.max(0, idx - 9);
    const hi = Math.min(values.length - 1, idx + 9);
    for (let i = lo; i <= hi; i++) {
      const node = items.current[i];
      if (!node) continue;
      const d = i - pos;
      const a = Math.abs(d);
      const scale = Math.max(0.4, 1 - 0.24 * a);
      const opacity = Math.max(0.06, 1 - 0.3 * a);
      const rot = Math.max(-62, Math.min(62, d * 17));
      node.style.transform = `perspective(360px) rotateY(${rot}deg) scale(${scale})`;
      node.style.opacity = String(opacity);
    }
    if (idx !== liveRef.current) {
      liveRef.current = idx;
      setLive(idx);
      if (touching.current) {
        try {
          haptics.selection();
        } catch {
          /* 不支援就算了 */
        }
      }
    }
  }, [itemWidth, values.length]);

  const requestPaint = useCallback(() => {
    if (frame.current == null) frame.current = requestAnimationFrame(paint);
  }, [paint]);

  const scrollToIndex = useCallback(
    (i: number, smooth: boolean) => {
      const el = scroller.current;
      if (!el) return;
      el.scrollTo({ left: i * itemWidth, behavior: smooth && !reduced() ? "smooth" : "auto" });
    },
    [itemWidth],
  );

  /** 停下來：交出數值 */
  const settle = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    touching.current = false;
    kbTarget.current = null;
    const i = Math.max(0, Math.min(values.length - 1, Math.round(el.scrollLeft / itemWidth)));
    const v = values[i];
    if (Math.abs(el.scrollLeft - i * itemWidth) > 1) scrollToIndex(i, true);
    if (v !== valueRef.current) {
      onChangeRef.current(v);
      // 父層可能把值夾住（或不接受）：下一輪再對齊一次
      setResync((n) => n + 1);
    }
  }, [values, itemWidth, scrollToIndex]);

  const scheduleSettle = useCallback(
    (ms: number) => {
      if (settleTimer.current) window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(() => {
        settleTimer.current = null;
        if (!dragging.current) settle();
      }, ms);
    },
    [settle],
  );

  // 第一次：直接放到目前的值
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollLeft = indexOf(valueRef.current) * itemWidth;
    paint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 父層的值變了（或剛交出去的值被夾住）：沒在操作時滑過去
  useEffect(() => {
    if (touching.current || dragging.current) return;
    const el = scroller.current;
    if (!el) return;
    const i = indexOf(value);
    if (Math.abs(el.scrollLeft - i * itemWidth) > 1) scrollToIndex(i, true);
  }, [value, resync, indexOf, itemWidth, scrollToIndex]);


  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => {
      requestPaint();
      // 沒有 scrollend 的瀏覽器：停 140ms 當作停下來
      if (!("onscrollend" in window)) scheduleSettle(140);
    };
    const onScrollEnd = () => {
      if (!dragging.current) scheduleSettle(0);
    };
    const onWheel = (e: WheelEvent) => {
      // 直向滾輪也能轉
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        touching.current = true;
        el.scrollLeft += e.deltaY;
        scheduleSettle(160);
      } else {
        touching.current = true;
      }
    };
    const onTouch = () => {
      touching.current = true;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("scrollend", onScrollEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouch, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("scrollend", onScrollEnd);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouch);
      if (frame.current != null) cancelAnimationFrame(frame.current);
      if (settleTimer.current) window.clearTimeout(settleTimer.current);
    };
  }, [requestPaint, scheduleSettle]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = scroller.current;
    if (!el) return;
    dragging.current = true;
    touching.current = true;
    drag.current = { x: e.clientX, left: el.scrollLeft, lastX: e.clientX, lastT: performance.now(), v: 0, moved: false };
    el.style.scrollSnapType = "none";
    el.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const el = scroller.current;
    if (!el) return;
    const d = drag.current;
    const t = performance.now();
    const dt = Math.max(1, t - d.lastT);
    d.v = 0.8 * ((e.clientX - d.lastX) / dt) + 0.2 * d.v;
    d.lastX = e.clientX;
    d.lastT = t;
    if (Math.abs(e.clientX - d.x) > 3) d.moved = true;
    el.scrollLeft = d.left - (e.clientX - d.x);
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const el = scroller.current;
    dragging.current = false;
    if (!el) return;
    el.releasePointerCapture?.(e.pointerId);
    const d = drag.current;
    // 慣性：速度（px/ms）× 一段時間，再吸到最近的格子
    const fling = d.moved ? -d.v * 260 : 0;
    const target = Math.max(0, Math.min(values.length - 1, Math.round((el.scrollLeft + fling) / itemWidth)));
    el.style.scrollSnapType = "";
    if (d.moved) {
      scrollToIndex(target, true);
      scheduleSettle(reduced() ? 0 : 420);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = kbTarget.current ?? liveRef.current;
    const map: Record<string, number> = {
      ArrowLeft: i - 1,
      ArrowDown: i - 1,
      ArrowRight: i + 1,
      ArrowUp: i + 1,
      PageDown: i - 5,
      PageUp: i + 5,
      Home: 0,
      End: values.length - 1,
    };
    if (!(e.key in map)) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(values.length - 1, map[e.key]));
    if (next === i) return;
    kbTarget.current = next;
    scrollToIndex(next, true);
    if (values[next] !== valueRef.current) onChangeRef.current(values[next]);
  };

  const dark = tone === "dark";
  const shown = values[live];

  return (
    <div className={cn("relative select-none", className)}>
      {/* 中間的鏡片 */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1 bottom-1 left-1/2 -translate-x-1/2 rounded-2xl",
          dark ? "bg-white/14 ring-1 ring-white/20" : "bg-sea-50 ring-1 ring-sea-100",
        )}
        style={{ width: itemWidth + 8 }}
      />
      <div
        ref={scroller}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={shown}
        aria-valuetext={`${shown} ${unit}`.trim()}
        aria-orientation="horizontal"
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={cn(
          "relative flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "cursor-grab active:cursor-grabbing focus-visible:ring-2",
          dark ? "focus-visible:ring-white/70" : "focus-visible:ring-sea-400",
        )}
        style={{
          paddingInline: `calc(50% - ${itemWidth / 2}px)`,
          maskImage: "linear-gradient(to right, transparent, #000 18%, #000 82%, transparent)",
          WebkitMaskImage: "linear-gradient(to right, transparent, #000 18%, #000 82%, transparent)",
        }}
      >
        {values.map((v, i) => {
          const major = Math.round(v) % 5 === 0;
          return (
            <div
              key={v}
              aria-hidden
              onClick={() => {
                if (drag.current.moved) return;
                touching.current = true;
                scrollToIndex(i, true);
                scheduleSettle(reduced() ? 0 : 450);
              }}
              className="relative flex h-[76px] shrink-0 snap-center flex-col items-center justify-start pt-2"
              style={{ width: itemWidth }}
            >
              <div
                ref={(n) => {
                  items.current[i] = n;
                }}
                className="flex flex-col items-center will-change-transform"
                style={{ transformOrigin: "50% 60%" }}
              >
                <span
                  className={cn(
                    "tabular text-[34px] leading-none font-bold tracking-tight",
                    i === live ? (dark ? "text-white" : "text-ink-900") : dark ? "text-white/85" : "text-ink-500",
                  )}
                >
                  {v}
                </span>
              </div>
              {/* 尺的刻度：每格一條，5 的倍數長一點；格與格之間一條短的 */}
              <span
                className={cn(
                  "absolute bottom-2 left-1/2 w-[2px] -translate-x-1/2 rounded-full",
                  major ? "h-3.5" : "h-2.5",
                  i === live ? "bg-sun-400" : dark ? (major ? "bg-white/55" : "bg-white/35") : major ? "bg-ink-300" : "bg-sand-300",
                )}
              />
              <span className={cn("absolute bottom-2 left-0 h-1.5 w-px -translate-x-1/2 rounded-full", dark ? "bg-white/25" : "bg-sand-300")} />
            </div>
          );
        })}
      </div>
      {/* 中間的指針 */}
      <span aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[6px] border-b-[7px] border-x-transparent border-b-sun-400" />
    </div>
  );
}
