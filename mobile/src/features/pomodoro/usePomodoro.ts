/**
 * 畫面用的番茄鐘介面（相機計時疊層、房間任務卡、設定面板共用）：
 *
 *   const pomo = usePomodoro(session);   // session＝我的計時（沒有就 null）
 *   pomo.state     // PomoState（還沒存過時是「依任務記住的模式」算出來的初始值）
 *   pomo.active    // 番茄模式中
 *   pomo.setMode("pomo" | "free")      // 只換顯示方式，不開始、不暫停、不重置
 *   pomo.setWork(n) / setBreak(n) / setAuto(b)
 *   pomo.nextRound()   // 休息中／休息結束 → 開始下一輪（計時器繼續）
 *   pomo.resetRound()  // 這一輪從現在重新倒數
 *
 * 轉換（專注到點自動暫停、休息結束自動開始）由 <PomodoroDriver />（app/_layout.tsx）負責，畫面只顯示。
 * 倒數數字用 <PomoCountdown />（只重繪自己）。
 */
import { useCallback, useMemo } from "react";
import type { TaskSession } from "@paipai/core/types";
import { useActions, useData } from "@/data/store";
import { haptics } from "@/lib/haptics";
import { initialState, resetRound as resetRoundOf, switchMode, withBreak, withWork, type PomoMode, type PomoState } from "./model";
import { askNotifyPermission } from "./notify";
import { readPrefs, readSession, readTaskMode, usePomoVersion, writeSession, writeTaskMode } from "./store";
import { tr } from "@/i18n";

const serverNow = (offsetMs: number) => Date.now() + offsetMs;

/** 這段計時現在的狀態（沒存過就用任務記住的模式算初始值；不寫入） */
export function pomoStateFor(session: TaskSession, offsetMs: number): PomoState {
  return readSession(session.id) ?? initialState(session, readPrefs(), readTaskMode(session.taskId), serverNow(offsetMs));
}

export function usePomodoro(session: TaskSession | null | undefined) {
  const v = usePomoVersion();
  const offset = useData((s) => s.sync.clockOffsetMs);
  const actions = useActions();
  const sessionKey = session ? `${session.id}:${session.status}:${session.accumulatedSeconds}:${session.resumedAt}` : "";

  const state = useMemo(
    () => (session ? pomoStateFor(session, offset) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionKey, offset, v],
  );

  const save = useCallback(
    (fn: (st: PomoState, s: TaskSession, now: number) => PomoState) => {
      if (!session) return null;
      const now = serverNow(offset);
      const next = fn(pomoStateFor(session, offset), session, now);
      writeSession(next);
      return next;
    },
    [session, offset],
  );

  const setMode = useCallback(
    (mode: PomoMode) => {
      if (!session) return;
      haptics.select();
      writeTaskMode(session.taskId, mode);
      save((st, s, now) => switchMode(st, s, mode, now));
      if (mode === "pomo") void askNotifyPermission();
    },
    [session, save],
  );

  const setWork = useCallback((n: number) => void save((st, s, now) => withWork(st, s, n, now)), [save]);
  const setBreak = useCallback((n: number) => void save((st) => withBreak(st, n)), [save]);
  const setAuto = useCallback((auto: boolean) => void save((st) => ({ ...st, auto })), [save]);

  /** 休息中（或休息結束）→ 開始下一輪：計時器繼續，Driver 看到「休息中但在跑」就換到下一輪 */
  const nextRound = useCallback(() => {
    if (!session) return { ok: false as const, error: tr("pomodoro.theresNoTimerRunning") };
    haptics.medium();
    if (session.status === "paused") return actions.resumeTimer();
    save((st, s, now) => (st.phase === "work" ? st : { ...st, phase: "work", round: st.round + 1, workStart: s.accumulatedSeconds + Math.max(0, (now - Date.parse(s.resumedAt ?? new Date(now).toISOString())) / 1000) }));
    return { ok: true as const };
  }, [session, actions, save]);

  /** 這一輪重新倒數（休息中按＝提早回來專注，計時器繼續） */
  const resetRound = useCallback(() => {
    if (!session) return;
    haptics.light();
    const wasResting = pomoStateFor(session, offset).phase !== "work";
    save((st, s, now) => resetRoundOf(st, s, now));
    if (wasResting && session.status === "paused") actions.resumeTimer();
  }, [session, offset, save, actions]);

  return {
    state,
    active: !!state && state.mode === "pomo",
    offsetMs: offset,
    setMode,
    setWork,
    setBreak,
    setAuto,
    nextRound,
    resetRound,
  };
}

export type Pomodoro = ReturnType<typeof usePomodoro>;
