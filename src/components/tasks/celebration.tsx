"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { celebrate } from "@/lib/celebrate";
import { formatDateShort, todayKey } from "@/lib/dates";
import { dayStatus, getMyTasks, roomProgress, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/**
 * 完成回饋：使用者自己的操作前呼叫 arm()，接下來的狀態變化跟操作前比較，
 * 剛好跨過門檻才放煙火（載入、別人的更新都不會觸發）。
 */
const ArmContext = createContext<() => void>(() => {});
/** 任務頁選到的日期（DayStrip）；沒有 scope 時是 null＝今天 */
const DateContext = createContext<string | null>(null);

/** 任務頁選到的日期；不在任務頁時回傳今天 */
export function useTaskDate(): string {
  return useContext(DateContext) ?? todayKey();
}

/** 在呼叫 actions.xxx 之前呼叫回傳的函式 */
export function useCelebrateArm() {
  return useContext(ArmContext);
}

interface Snapshot {
  date: string;
  done: Set<string>;
  all: boolean;
  /** 共同進度的四分之一刻度（0..4）；沒有共同目標為 -1 */
  quarter: number;
}

export function CelebrationScope({ roomId, date, children }: { roomId: string; date: string; children: React.ReactNode }) {
  const { state } = usePrototype();
  const armedUntil = useRef(0);
  const prev = useRef<Snapshot | null>(null);

  const snap = useMemo<Snapshot>(() => {
    const me = state.currentUserId;
    const tasks = getMyTasks(state, roomId, me);
    const progress = tasks.map((t) => taskDayProgress(state, t, me, date));
    const done = new Set(progress.filter((p) => p.done).map((p) => p.task.id));
    const rp = roomProgress(state, roomId);
    return {
      date,
      done,
      all: dayStatus(state, roomId, me, date).allDone,
      quarter: rp.enabled && rp.target > 0 ? Math.min(4, Math.floor(rp.ratio * 4)) : -1,
    };
  }, [state, roomId, date]);

  useEffect(() => {
    const before = prev.current;
    prev.current = snap;
    if (!before || before.date !== snap.date || Date.now() > armedUntil.current) return;
    const label = snap.date === todayKey() ? "今天" : formatDateShort(snap.date);

    const newlyDone = [...snap.done].filter((id) => !before.done.has(id));
    const changed = newlyDone.length > 0 || snap.all !== before.all || snap.quarter !== before.quarter;
    if (!changed) return;
    armedUntil.current = 0;

    // 一次操作只放一種煙火，挑最大的
    if (snap.quarter >= 4 && before.quarter >= 0 && before.quarter < 4) {
      celebrate("big", "抵達終點！");
      return;
    }
    if (snap.all && !before.all) {
      celebrate("big", `${label}全部完成！`);
      return;
    }
    if (snap.quarter > before.quarter && before.quarter >= 0 && snap.quarter > 0) {
      celebrate("small", `船前進到 ${snap.quarter * 25}%`);
      return;
    }
    if (newlyDone.length > 0) {
      const task = state.tasks.find((t) => t.id === newlyDone[0]);
      if (!task) return;
      celebrate("small", task.trackingType === "checklist" ? `「${task.title}」全部勾完了！` : `${label}的「${task.title}」完成了！`);
    }
  }, [snap, state.tasks]);

  const arm = useCallback(() => {
    armedUntil.current = Date.now() + 2500;
  }, []);

  return (
    <ArmContext.Provider value={arm}>
      <DateContext.Provider value={date}>{children}</DateContext.Provider>
    </ArmContext.Provider>
  );
}
