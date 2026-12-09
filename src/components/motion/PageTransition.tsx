"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

/**
 * 換頁動畫：每次路徑改變，頁面內容（最外層的 <main>，也就是 <Page>）淡入＋上移 6px。
 * - 只動 <main>，不動外框，所以房間底部導覽這類 fixed 元素不會跟著晃。
 * - 不用 key 重新掛載，房間外框（RoomShell）的狀態不會被清掉。
 * - 第一次載入（伺服器已畫好）不播，避免閃一下；減少動態效果時不播。
 * - 房間底部五個分頁之間切換不播（像原生 App 的分頁一樣立刻出現，不會覺得卡）；
 *   新頁面裡 .anim-in／.stagger 的錯開進場（最多要 ~0.6 秒才全部出現）也直接跳到結尾。
 * - 其他換頁：從半透明開始、180ms，內容一出來就看得到，不會先白一下。
 */
const ROOM_TAB = /^\/r\/([^/]+)(?:\/(tasks|chat|journal|progress))?\/?$/;

/** 同一個房間的兩個主分頁之間切換 */
function isRoomTabSwitch(from: string | null, to: string) {
  if (!from) return false;
  const a = ROOM_TAB.exec(from);
  const b = ROOM_TAB.exec(to);
  return !!a && !!b && a[1] === b[1];
}

export function PageTransition({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const prev = useRef<string | null>(null);

  useLayoutEffect(() => {
    const from = prev.current;
    prev.current = pathname;
    if (from === null || from === pathname) return;
    const root = ref.current;
    if (isRoomTabSwitch(from, pathname)) {
      if (root && typeof document.getAnimations === "function") {
        // 這時新頁面剛掛上、還沒畫出來：把進場動畫直接完成，第一格畫面就是完整內容
        for (const a of document.getAnimations()) {
          if ((a as CSSAnimation).animationName === "oar-rise") a.finish();
        }
      }
      return;
    }
    if (!root || typeof root.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const mains = Array.from(root.querySelectorAll("main")).filter((m) => !m.parentElement?.closest("main"));
    const anims = mains.map((el) =>
      el.animate([{ opacity: 0.35, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], {
        duration: 180,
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
