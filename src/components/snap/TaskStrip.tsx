"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { haptics } from "@/lib/haptics";

export interface StripItem {
  /** 任務 id；null＝只是分享 */
  taskId: string | null;
  label: string;
  /** 今天完成了 */
  done?: boolean;
}

/** 離中心多遠就完全變淡／變小（px） */
const FADE_PX = 110;

/**
 * 像 iPhone 相機切「拍照／錄影」的左右滑轉盤：中間那個就是選到的。
 * 左右滑（手指／觸控板）、滑鼠拖曳、點一下、鍵盤左右鍵都可以切換，停下來會吸到正中間。
 */
export function TaskStrip({
  items,
  selected,
  onSelect,
  resetKey,
}: {
  items: StripItem[];
  /** 目前選到的 index */
  selected: number;
  onSelect: (index: number) => void;
  /** 換房間時改變：直接跳到選到的那個，不用動畫 */
  resetKey: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const nearest = useRef(selected);
  const raf = useRef(0);
  const settleTimer = useRef(0);
  const drag = useRef<{ x: number; left: number; id: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const lastReset = useRef<string | null>(null);
  const selectedRef = useRef(selected);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    selectedRef.current = selected;
    onSelectRef.current = onSelect;
  });

  const targetLeft = useCallback((i: number) => {
    const el = itemRefs.current[i];
    const sc = scroller.current;
    if (!el || !sc) return null;
    return el.offsetLeft + el.offsetWidth / 2 - sc.clientWidth / 2;
  }, []);

  /** 依離中心的距離調整大小／透明度，並標出現在在中間的那個 */
  const paint = useCallback(() => {
    raf.current = 0;
    const sc = scroller.current;
    if (!sc) return;
    const center = sc.scrollLeft + sc.clientWidth / 2;
    let best = 0;
    let bestD = Infinity;
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const d = el.offsetLeft + el.offsetWidth / 2 - center;
      const t = Math.min(1, Math.abs(d) / FADE_PX);
      el.style.transform = `scale(${1 - 0.14 * t})`;
      el.style.opacity = String(1 - 0.58 * t);
      if (Math.abs(d) < bestD) {
        bestD = Math.abs(d);
        best = i;
      }
    });
    if (best !== nearest.current || !itemRefs.current[best]?.dataset.on) {
      itemRefs.current.forEach((el, i) => {
        if (!el) return;
        if (i === best) el.dataset.on = "1";
        else delete el.dataset.on;
      });
      if (best !== nearest.current) haptics.selection();
      nearest.current = best;
    }
  }, []);

  const settle = useCallback(() => {
    if (drag.current) return;
    if (nearest.current !== selectedRef.current) onSelectRef.current(nearest.current);
  }, []);

  // 捲動：重畫＋停下來時選中間那個
  useEffect(() => {
    const sc = scroller.current;
    if (!sc) return;
    const hasScrollEnd = "onscrollend" in window;
    const onScroll = () => {
      if (!raf.current) raf.current = requestAnimationFrame(paint);
      if (!hasScrollEnd) {
        window.clearTimeout(settleTimer.current);
        settleTimer.current = window.setTimeout(settle, 140);
      }
    };
    const onEnd = () => {
      paint();
      settle();
    };
    sc.addEventListener("scroll", onScroll, { passive: true });
    if (hasScrollEnd) sc.addEventListener("scrollend", onEnd);
    const ro = new ResizeObserver(() => {
      const left = targetLeft(selectedRef.current);
      if (left != null) sc.scrollTo({ left, behavior: "instant" });
      paint();
    });
    ro.observe(sc);
    return () => {
      sc.removeEventListener("scroll", onScroll);
      sc.removeEventListener("scrollend", onEnd);
      ro.disconnect();
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = 0;
      window.clearTimeout(settleTimer.current);
    };
  }, [paint, settle, targetLeft]);

  // 選到的改變（點一下、換房間）：捲到正中間
  const itemsSig = items.map((x) => x.taskId ?? "-").join("|");
  useLayoutEffect(() => {
    const sc = scroller.current;
    const left = targetLeft(selected);
    if (!sc || left == null) return;
    const jump = lastReset.current !== resetKey;
    lastReset.current = resetKey;
    if (Math.abs(sc.scrollLeft - left) > 1) sc.scrollTo({ left, behavior: jump ? "instant" : "smooth" });
    if (jump) nearest.current = selected;
    paint();
  }, [selected, resetKey, itemsSig, targetLeft, paint]);

  // 滑鼠拖曳（手指和觸控板用原生捲動）
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !scroller.current) return;
    drag.current = { x: e.clientX, left: scroller.current.scrollLeft, id: e.pointerId, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const sc = scroller.current;
    if (!d || d.id !== e.pointerId || !sc) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 5) return;
    if (!d.moved) {
      d.moved = true;
      sc.style.scrollSnapType = "none";
      sc.setPointerCapture?.(e.pointerId);
    }
    sc.scrollLeft = d.left - dx;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    const sc = scroller.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId || !sc || !d.moved) return;
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
    paint();
    const i = nearest.current;
    const left = targetLeft(i);
    if (left != null) sc.scrollTo({ left, behavior: "smooth" });
    window.setTimeout(() => (sc.style.scrollSnapType = ""), 380);
    if (i !== selectedRef.current) onSelectRef.current(i);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = Math.max(0, Math.min(items.length - 1, selected + (e.key === "ArrowRight" ? 1 : -1)));
    if (i !== selected) {
      onSelect(i);
      itemRefs.current[i]?.focus({ preventScroll: true });
    }
  };

  return (
    <div
      ref={scroller}
      role="radiogroup"
      aria-label="要打卡哪一件？左右滑換任務"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className="task-strip relative -mx-4 flex h-11 snap-x snap-mandatory items-start overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <span aria-hidden className="w-1/2 shrink-0" />
      {items.map((it, i) => {
        const on = i === selected;
        return (
          <button
            key={it.taskId ?? "share"}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => {
              if (suppressClick.current) return;
              if (i !== selected) onSelect(i);
            }}
            className="task-strip-item relative flex h-9 shrink-0 snap-center items-center px-3 text-[15px] text-ink-500 will-change-transform"
          >
            {/* 粗體的隱形複本先佔好寬度，選到時變粗才不會跳動 */}
            <span className="grid max-w-[9.5rem]">
              <span aria-hidden className="invisible col-start-1 row-start-1 truncate font-bold">
                {it.label}
                {it.done && " ✓"}
              </span>
              <span className="task-strip-label col-start-1 row-start-1 truncate text-center">
                {it.label}
                {it.done && <span className="text-leaf-600"> ✓</span>}
              </span>
            </span>
          </button>
        );
      })}
      <span aria-hidden className="w-1/2 shrink-0" />
    </div>
  );
}

/** 計時中：轉盤鎖住，只顯示正在計時的那件 */
export function LockedStrip({ label, onTap }: { label: string; onTap: () => void }) {
  return (
    <div className="flex h-11 items-start justify-center">
      <button
        type="button"
        onClick={onTap}
        aria-label={`計時中：${label}。抵達之後就能換任務`}
        className="snap-press relative flex h-9 max-w-full items-center gap-2 px-3"
      >
        <span className="tabular rounded-full bg-sun-100 px-2 py-0.5 text-[11px] font-bold text-ink-700">⏱ 計時中</span>
        <span className="relative min-w-0">
          <span className="block truncate text-[15px] font-bold text-sea-600">{label}</span>
          <span aria-hidden className="absolute -bottom-[7px] left-1/2 h-[5px] w-[5px] -translate-x-1/2 rounded-full bg-sea-500" />
        </span>
      </button>
    </div>
  );
}
