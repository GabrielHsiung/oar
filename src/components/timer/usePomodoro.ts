"use client";

import { useCallback, useEffect, useMemo } from "react";
import { celebrate } from "@/lib/celebrate";
import { haptics } from "@/lib/haptics";
import { isNativeApp } from "@/lib/native";
import { sessionElapsedSeconds } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { TaskSession } from "@/lib/types";
import { POMO_PREFS_KEY, pomoKey, readLocal, useLocalRaw, writeLocal } from "./local";

/** 轉盤範圍（分鐘） */
export const WORK_RANGE = { min: 5, max: 90 } as const;
export const BREAK_RANGE = { min: 1, max: 30 } as const;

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
  /** 這段計時已經開過番茄鐘（之後切來切去都沿用進度，不再重置） */
  armed?: boolean;
}

const DEFAULT: PomoState = { mode: "free", work: 25, brk: 5, round: 1, phase: "work", workStart: 0, breakEnd: 0 };

function prefs(): Pick<PomoState, "work" | "brk"> {
  const p = readLocal<Partial<PomoState>>(POMO_PREFS_KEY);
  return { work: p?.work ?? DEFAULT.work, brk: p?.brk ?? DEFAULT.brk };
}

/** 番茄鐘一段結束：App 內用原生「成功」回饋；網頁照舊用比較長的震動（像鬧鐘，要感覺得到） */
function vibrate(pattern: number | number[]) {
  if (isNativeApp()) {
    haptics.success();
    return;
  }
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
        const p = JSON.parse(raw) as Partial<PomoState>;
        return { ...DEFAULT, ...p, armed: p.armed ?? p.mode === "pomo" };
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
    const p = readLocal<Partial<PomoState>>(key) ?? {};
    return { ...DEFAULT, ...prefs(), ...p, armed: p.armed ?? p.mode === "pomo" };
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

  /**
   * 切換「自由計時 ⇄ 番茄鐘」只換顯示方式，**絕不**開始或暫停計時器（那只由開始／暫停／繼續按鈕決定）。
   * - 第一次切到番茄鐘：從「現在」開始第 1 輪專注（不會因為自由計時已經跑了 40 分鐘就立刻跳去休息）。
   * - 之後切回自由計時再切回來：沿用原本的輪數與這一輪的進度（倒數在自由計時期間照樣跟著計時器走）。
   *   若回來時這一輪其實已經超過專注長度，就直接從現在開始下一輪，不會自動暫停。
   * - 休息中切走再切回來：休息倒數照舊；計時器維持暫停，直到使用者自己按繼續。
   */
  const setMode = (mode: PomoMode) => {
    const s = fresh();
    if (mode === s.mode) return;
    if (mode === "free") {
      save({ mode });
      return;
    }
    const el = session ? sessionElapsedSeconds(session, new Date()) : 0;
    const armed = s.armed ?? false;
    if (!armed) save({ mode, armed: true, round: 1, phase: "work", workStart: el, breakEnd: 0 });
    else if (s.phase === "work" && el - s.workStart >= s.work * 60) save({ mode, round: s.round + 1, workStart: el });
    else save({ mode });
  };

  /** 改專注長度：不能短於這一輪已經專注的時間（不然會立刻跳去休息、自動暫停） */
  const setWork = (work: number) => {
    const s = fresh();
    if (s.mode === "pomo" && s.phase === "work" && session) {
      const done = sessionElapsedSeconds(session, new Date()) - s.workStart;
      work = Math.max(work, Math.floor(done / 60) + 1);
    }
    save({ work: Math.min(WORK_RANGE.max, work) });
  };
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
