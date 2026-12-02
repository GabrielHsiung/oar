"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

/**
 * 換頁動畫：每次路徑改變，頁面內容（最外層的 <main>，也就是 <Page>）淡入＋上移 8px。
 * - 只動 <main>，不動外框，所以房間底部導覽這類 fixed 元素不會跟著晃。
 * - 不用 key 重新掛載，房間外框（RoomShell）的狀態不會被清掉。
 * - 第一次載入（伺服器已畫好）不播，避免閃一下；減少動態效果時不播。
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const first = useRef(true);

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const root = ref.current;
    if (!root || typeof root.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const mains = Array.from(root.querySelectorAll("main")).filter((m) => !m.parentElement?.closest("main"));
    const anims = mains.map((el) =>
      el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], {
        duration: 240,
        easing: "cubic-bezier(0.22, 0.8, 0.3, 1)",
      }),
    );
    return () => anims.forEach((a) => a.cancel());
  }, [pathname]);

  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}
