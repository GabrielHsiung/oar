"use client";

import { useRef } from "react";
import { haptics } from "@/lib/haptics";

/** 長按（預設 500ms）觸發；移動或放開就取消。回傳要展開到元素上的事件。 */
export function useLongPress(onLongPress: () => void, ms = 500) {
  const timer = useRef<number | null>(null);
  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  return {
    onPointerDown: () => {
      clear();
      timer.current = window.setTimeout(() => {
        timer.current = null;
        haptics.medium();
        onLongPress();
      }, ms);
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onPointerMove: (e: React.PointerEvent) => {
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clear();
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}
