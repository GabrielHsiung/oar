"use client";

import { useCallback, useEffect, useMemo } from "react";
import { celebrate } from "@/lib/celebrate";
import { sessionElapsedSeconds } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { TaskSession } from "@/lib/types";
import { POMO_PREFS_KEY, pomoKey, readLocal, useLocalRaw, writeLocal } from "./local";

export const WORK_PRESETS = [15, 25, 50] as const;
export const BREAK_PRESETS = [3, 5, 10] as const;

export type PomoMode = "free" | "pomo";
/** work：專注中；break：休息倒數（計時已暫停）；ready：休息結束，等使用者按「繼續下一輪」 */
export type PomoPhase = "work" | "break" | "ready";

export interface PomoState {
  mode: PomoMode;
  /** 專注分鐘 */
  work: number;
  /** 休息分鐘 */
  brk: number;
  round: number;
  phase: PomoPhase;
  /** 這一輪開始時，計時器已累積的秒數（只算專注時間） */
  workStart: number;
  /** 休息結束的時間（epoch ms） */
  breakEnd: number;
}

const DEFAULT: PomoState = { mode: "free", work: 25, brk: 5, round: 1, phase: "work", workStart: 0, breakEnd: 0 };

function prefs(): Pick<PomoState, "work" | "brk"> {
  const p = readLocal<Partial<PomoState>>(POMO_PREFS_KEY);
  return { work: p?.work ?? DEFAULT.work, brk: p?.brk ?? DEFAULT.brk };
}

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* 不支援就算了 */
  }
}

const pad = (n: number) => String(n).padStart(2, "0");
export const formatCountdown = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

/**
 * 番茄鐘：專注 N 分 → 自動暫停計時＋震動＋小慶祝 → 休息倒數 → 提示「繼續下一輪」。
 * 只有專注時間會被計時（休息時計時器是暫停的）。
 * 可以在多個元件同時使用：狀態轉換前都會重新讀 localStorage，同一個轉換只會發生一次。
 */
export function usePomodoro(session: TaskSession | undefined, now: Date) {
  const { actions } = usePrototype();
  const key = session ? pomoKey(session.id) : null;
  const raw = useLocalRaw(key);
  const state = useMemo<PomoState>(() => {
    if (raw) {
      try {
        return { ...DEFAULT, ...(JSON.parse(raw) as Partial<PomoState>) };
      } catch {
        /* fallthrough */
      }
    }
    return { ...DEFAULT, ...prefs() };
  }, [raw]);

  const running = session?.status === "running";
  const elapsed = session ? sessionElapsedSeconds(session, now) : 0;
  const nowMs = now.getTime();

  const fresh = useCallback((): PomoState => {
    if (!key) return DEFAULT;
    return { ...DEFAULT, ...prefs(), ...(readLocal<Partial<PomoState>>(key) ?? {}) };
  }, [key]);

  const save = useCallback(
    (patch: Partial<PomoState>) => {
      if (!key) return;
      const next = { ...fresh(), ...patch };
      writeLocal(key, next);
      if (patch.work !== undefined || patch.brk !== undefined) writeLocal(POMO_PREFS_KEY, { work: next.work, brk: next.brk });
    },
    [key, fresh],
  );

  // 自動轉換階段
  useEffect(() => {
    if (!session || !key) return;
    const s = fresh();
    if (s.mode !== "pomo") return;
    const el = sessionElapsedSeconds(session, new Date());
    if (s.phase === "work" && session.status === "running" && el - s.workStart >= s.work * 60) {
      writeLocal(key, { ...s, phase: "break", breakEnd: Date.now() + s.brk * 60_000 });
      actions.pauseTimer();
      vibrate([200, 100, 200]);
      celebrate("small", `第 ${s.round} 輪專注完成，休息 ${s.brk} 分鐘`);
      return;
    }
    if (s.phase === "break" && Date.now() >= s.breakEnd) {
      writeLocal(key, { ...s, phase: "ready" });
      vibrate([120, 80, 120, 80, 120]);
      return;
    }
    // 休息中自己按了「繼續」：直接開始下一輪
    if (s.phase !== "work" && session.status === "running") {
      writeLocal(key, { ...s, phase: "work", round: s.round + 1, workStart: el });
    }
  }, [session, key, fresh, actions, nowMs]);

  const setMode = (mode: PomoMode) => {
    if (mode === state.mode) return;
    if (mode === "pomo") save({ mode, round: 1, phase: "work", workStart: elapsed });
    else save({ mode });
  };

  const setWork = (work: number) => save({ work });
  const setBreak = (brk: number) => {
    const s = fresh();
    save(s.phase === "break" ? { brk, breakEnd: s.breakEnd + (brk - s.brk) * 60_000 } : { brk });
  };

  /** 休息結束（或跳過休息）→ 繼續計時，開始下一輪 */
  const nextRound = () => {
    const s = fresh();
    save({ phase: "work", round: s.round + 1, workStart: elapsed });
    if (!running) {
      const r = actions.resumeTimer();
      return r;
    }
    return { ok: true as const };
  };

  const workLeft = state.work * 60 - (elapsed - state.workStart);
  const breakLeft = (state.breakEnd - nowMs) / 1000;
  const active = Boolean(session) && state.mode === "pomo";

  return {
    state,
    active,
    workLeft,
    breakLeft,
    /** 圓環比例：專注時是這一輪已過的比例，休息時是休息已過的比例 */
    ratio:
      state.phase === "work"
        ? Math.min(1, Math.max(0, 1 - workLeft / (state.work * 60)))
        : state.phase === "break"
          ? Math.min(1, Math.max(0, 1 - breakLeft / (state.brk * 60)))
          : 1,
    setMode,
    setWork,
    setBreak,
    nextRound,
  };
}

export type Pomodoro = ReturnType<typeof usePomodoro>;

/** 一行狀態文字：卡片、底部計時列用 */
export function pomoLabel(p: Pomodoro): string | null {
  if (!p.active) return null;
  if (p.state.phase === "work") return `番茄鐘 第 ${p.state.round} 輪・剩 ${formatCountdown(p.workLeft)}`;
  if (p.state.phase === "break") return `休息中・${formatCountdown(p.breakLeft)}`;
  return "休息結束，繼續下一輪？";
}
