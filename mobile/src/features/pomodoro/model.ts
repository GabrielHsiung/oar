/**
 * 番茄鐘的純邏輯（不碰 React、MMKV、通知）：和網頁 src/components/timer/usePomodoro.ts 同一套語意，
 * 但**全部從時間戳算**——App 在背景（JS 不跑）時到點也沒關係，回前景時 advance() 會把錯過的轉換
 * 依序補上（暫停／繼續的時間算在「該發生的那一刻」，不是回來的時候）。
 *
 * 時間一律用**伺服器時鐘**的 ms（和 state.sessions 同一個時鐘；裝置時間＝伺服器時間 − clockOffsetMs）。
 *
 * 規則（網頁 v10 #2）：
 * - 切換「一般 ⇄ 番茄」只換顯示方式，**不開始、不暫停、不重置**計時器。
 * - 第一次切到番茄：從「現在」開始第 1 輪（不會因為已經跑了 40 分鐘就立刻跳去休息）。
 * - 專注 N 分到 → 自動暫停計時（只有專注時間算進紀錄）→ 休息倒數 →
 *   自動開始下一輪（auto）或停在「休息結束」等使用者按「下一輪」。
 * - 休息中自己按了繼續：直接開始下一輪。
 */
import type { TaskSession } from "@paipai/core/types";
import { tr } from "@/i18n";

/** 轉盤範圍（分鐘）：和網頁一樣 */
export const WORK_RANGE = { min: 5, max: 90 } as const;
export const BREAK_RANGE = { min: 1, max: 30 } as const;

export type PomoMode = "free" | "pomo";
/** work：專注中；break：休息倒數（計時已暫停）；ready：休息結束，等使用者按「下一輪」 */
export type PomoPhase = "work" | "break" | "ready";

export interface PomoPrefs {
  /** 專注分鐘 */
  work: number;
  /** 休息分鐘 */
  brk: number;
  /** 休息結束自動開始下一輪 */
  auto: boolean;
}

export interface PomoState extends PomoPrefs {
  sessionId: string;
  mode: PomoMode;
  round: number;
  phase: PomoPhase;
  /** 這一輪開始時，計時器已累積的秒數（只算專注時間） */
  workStart: number;
  /** 休息結束的時間（伺服器時鐘 ms） */
  breakEnd: number;
  /** 這段計時已經開過番茄鐘（之後切來切去都沿用進度，不再重置） */
  armed: boolean;
}

export const DEFAULT_PREFS: PomoPrefs = { work: 25, brk: 5, auto: false };

export const clampWork = (n: number) => Math.max(WORK_RANGE.min, Math.min(WORK_RANGE.max, Math.round(n)));
export const clampBreak = (n: number) => Math.max(BREAK_RANGE.min, Math.min(BREAK_RANGE.max, Math.round(n)));

/** 只需要計時器的這幾個欄位（方便模擬） */
export type SessionClock = Pick<TaskSession, "status" | "accumulatedSeconds" | "resumedAt">;

export function elapsedAt(s: SessionClock, nowMs: number): number {
  const run = s.status === "running" && s.resumedAt ? (nowMs - Date.parse(s.resumedAt)) / 1000 : 0;
  return s.accumulatedSeconds + Math.max(0, run);
}

/** 新的一段計時（還沒存過）：依任務記住的模式決定一開始是不是番茄 */
export function initialState(session: Pick<TaskSession, "id"> & SessionClock, prefs: PomoPrefs, mode: PomoMode, nowMs: number): PomoState {
  const el = elapsedAt(session, nowMs);
  // 剛開始的計時從 0 算第 1 輪；在別台裝置已經跑很久的，從現在開始（不會一打開就跳休息）
  const workStart = mode === "pomo" && el < prefs.work * 60 ? 0 : el;
  return { ...prefs, sessionId: session.id, mode, round: 1, phase: "work", workStart, breakEnd: 0, armed: mode === "pomo" };
}

export type PomoEvent = { kind: "workDone"; round: number; brk: number; at: number } | { kind: "breakDone"; round: number; auto: boolean; at: number };
export type PomoOp = { kind: "pause" | "resume"; at: number };

/**
 * 把狀態推進到 nowMs：回傳新狀態、要對計時器做的事（帶時間）與發生過的事件。
 * 同一個輸入一定得到同一個輸出（多個畫面同時呼叫也只會有一次轉換：結果存起來後再算就沒有 ops）。
 */
export function advance(st: PomoState, session: SessionClock, nowMs: number): { st: PomoState; ops: PomoOp[]; events: PomoEvent[] } {
  const ops: PomoOp[] = [];
  const events: PomoEvent[] = [];
  if (st.mode !== "pomo") return { st, ops, events };
  let s = { ...st };
  // 模擬計時器（補算好幾輪時要知道每一步之後的狀態）
  let clock: SessionClock = { status: session.status, accumulatedSeconds: session.accumulatedSeconds, resumedAt: session.resumedAt };
  for (let guard = 0; guard < 24; guard++) {
    const running = clock.status === "running" && !!clock.resumedAt;
    if (s.phase === "work") {
      if (!running) break;
      const resumed = Date.parse(clock.resumedAt!);
      const endAt = resumed + (s.workStart + s.work * 60 - clock.accumulatedSeconds) * 1000;
      if (nowMs < endAt) break;
      const at = Math.max(resumed, endAt);
      ops.push({ kind: "pause", at });
      clock = { status: "paused", accumulatedSeconds: elapsedAt(clock, at), resumedAt: null };
      s = { ...s, phase: "break", breakEnd: at + s.brk * 60_000 };
      events.push({ kind: "workDone", round: s.round, brk: s.brk, at });
      continue;
    }
    if (running) {
      // 休息中／休息結束時自己按了繼續 → 從現在開始下一輪
      s = { ...s, phase: "work", round: s.round + 1, workStart: elapsedAt(clock, nowMs) };
      continue;
    }
    if (s.phase === "break") {
      if (nowMs < s.breakEnd) break;
      events.push({ kind: "breakDone", round: s.round, auto: s.auto, at: s.breakEnd });
      if (!s.auto) {
        s = { ...s, phase: "ready" };
        break;
      }
      ops.push({ kind: "resume", at: s.breakEnd });
      clock = { status: "running", accumulatedSeconds: clock.accumulatedSeconds, resumedAt: new Date(s.breakEnd).toISOString() };
      s = { ...s, phase: "work", round: s.round + 1, workStart: clock.accumulatedSeconds };
      continue;
    }
    break; // ready＋暫停：等使用者
  }
  return { st: s, ops, events };
}

/** 下一次會自己轉換的時間（伺服器時鐘 ms）；null＝不會（暫停中、等使用者、不是番茄） */
export function nextTransitionAt(st: PomoState, session: SessionClock): number | null {
  if (st.mode !== "pomo") return null;
  if (st.phase === "work") {
    if (session.status !== "running" || !session.resumedAt) return null;
    return Date.parse(session.resumedAt) + (st.workStart + st.work * 60 - session.accumulatedSeconds) * 1000;
  }
  if (st.phase === "break" && session.status !== "running") return st.breakEnd;
  return null;
}

/** 接下來會發生的事（排本機通知用）：auto 時往後推幾輪，最多 max 個 */
export function upcoming(st: PomoState, session: SessionClock, nowMs: number, max = 8): PomoEvent[] {
  if (st.mode !== "pomo") return [];
  const out: PomoEvent[] = [];
  let s = st;
  let clock = session;
  let t = nowMs;
  for (let i = 0; i < max; i++) {
    const at = nextTransitionAt(s, clock);
    if (at === null) break;
    t = Math.max(t, at) + 1;
    const r = advance(s, clock, t);
    if (!r.events.length) break;
    // advance 一次可能跑過好幾個事件（auto）；只取第一個，下一圈再往後推
    const e = r.events[0];
    out.push(e);
    if (e.kind === "workDone") {
      clock = { status: "paused", accumulatedSeconds: elapsedAt(clock, e.at), resumedAt: null };
      s = { ...s, phase: "break", breakEnd: e.at + s.brk * 60_000 };
    } else {
      if (!s.auto) break;
      clock = { status: "running", accumulatedSeconds: clock.accumulatedSeconds, resumedAt: new Date(e.at).toISOString() };
      s = { ...s, phase: "work", round: s.round + 1, workStart: clock.accumulatedSeconds };
    }
  }
  return out;
}

/** 畫面用：這一階段還剩幾秒、圓環比例 */
export function pomoTimes(st: PomoState, session: SessionClock, nowMs: number) {
  const el = elapsedAt(session, nowMs);
  const workLeft = st.work * 60 - (el - st.workStart);
  const breakLeft = (st.breakEnd - nowMs) / 1000;
  const ratio =
    st.phase === "work"
      ? Math.min(1, Math.max(0, 1 - workLeft / (st.work * 60)))
      : st.phase === "break"
        ? Math.min(1, Math.max(0, 1 - breakLeft / (st.brk * 60)))
        : 1;
  return { workLeft: Math.max(0, workLeft), breakLeft: Math.max(0, breakLeft), ratio, elapsed: el };
}

const pad = (n: number) => String(n).padStart(2, "0");
/** 倒數 mm:ss（無條件進位：剩 0.2 秒還是 00:01） */
export const formatCountdown = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

/** 切到番茄鐘：第一次從現在開始第 1 輪；之後沿用進度（這一輪已經超過的話從現在開始下一輪） */
export function switchMode(st: PomoState, session: SessionClock, mode: PomoMode, nowMs: number): PomoState {
  if (mode === st.mode) return st;
  if (mode === "free") return { ...st, mode };
  const el = elapsedAt(session, nowMs);
  if (!st.armed) return { ...st, mode, armed: true, round: 1, phase: "work", workStart: el, breakEnd: 0 };
  if (st.phase === "work" && el - st.workStart >= st.work * 60) return { ...st, mode, round: st.round + 1, workStart: el };
  return { ...st, mode };
}

/** 改專注長度：不能短於這一輪已經專注的時間（不然會立刻跳去休息、自動暫停） */
export function withWork(st: PomoState, session: SessionClock, work: number, nowMs: number): PomoState {
  let w = clampWork(work);
  if (st.mode === "pomo" && st.phase === "work") {
    const done = elapsedAt(session, nowMs) - st.workStart;
    w = Math.min(WORK_RANGE.max, Math.max(w, Math.floor(done / 60) + 1));
  }
  return { ...st, work: w };
}

/** 改休息長度：休息中的話倒數跟著延長／縮短 */
export function withBreak(st: PomoState, brk: number): PomoState {
  const b = clampBreak(brk);
  return st.phase === "break" ? { ...st, brk: b, breakEnd: st.breakEnd + (b - st.brk) * 60_000 } : { ...st, brk: b };
}

/** 重來：這一輪從現在重新開始（輪數不變；休息中就直接回到專注，計時器由呼叫端決定要不要繼續） */
export function resetRound(st: PomoState, session: SessionClock, nowMs: number): PomoState {
  return { ...st, phase: "work", workStart: elapsedAt(session, nowMs), breakEnd: 0 };
}

/** 全部重來：回到第 1 輪、從現在開始 */
export function resetAll(st: PomoState, session: SessionClock, nowMs: number): PomoState {
  return { ...st, armed: true, round: 1, phase: "work", workStart: elapsedAt(session, nowMs), breakEnd: 0 };
}

/** 一行狀態文字（卡片、計時膠囊、無障礙） */
export function pomoLabel(st: PomoState, times: { workLeft: number; breakLeft: number }): string {
  if (st.phase === "work") return tr("pomodoro.pomodoroRoundLeft", { round: st.round, countdown: formatCountdown(times.workLeft) });
  if (st.phase === "break") return tr("pomodoro.onABreak", { countdown: formatCountdown(times.breakLeft) });
  return tr("pomodoro.breaksOverReadyForThe");
}
