"use client";

import { useEffect, useRef } from "react";
import { closeOngoing, showOngoing } from "@/lib/ongoing";
import { getActiveSession, getTask, sessionElapsedSeconds } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/**
 * 我有進行中的計時時，透過 service worker 顯示常駐「前進中」通知，每分鐘更新；結束或取消後關掉。
 * 沒有通知權限或沒註冊 service worker 時什麼都不做。不畫任何東西。
 */
export function OngoingNotification() {
  const { state } = usePrototype();
  const session = getActiveSession(state);
  const title = session ? (getTask(state, session.taskId)?.title ?? "任務") : "";
  const had = useRef(false);

  useEffect(() => {
    if (!session) {
      if (had.current) {
        had.current = false;
        void closeOngoing();
      }
      return;
    }
    had.current = true;
    const push = () =>
      void showOngoing({
        taskTitle: title,
        minutes: sessionElapsedSeconds(session) / 60,
        paused: session.status !== "running",
        roomId: session.roomId,
      });
    push();
    // 對齊到下一個整分鐘，之後每分鐘更新
    const firstDelay = 60_000 - ((sessionElapsedSeconds(session) * 1000) % 60_000);
    let iv: number | undefined;
    const t = window.setTimeout(() => {
      push();
      iv = window.setInterval(push, 60_000);
    }, firstDelay + 200);
    return () => {
      window.clearTimeout(t);
      if (iv) window.clearInterval(iv);
    };
  }, [session, title]);

  return null;
}
