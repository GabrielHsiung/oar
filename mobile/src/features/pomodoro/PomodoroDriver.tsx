/**
 * 番茄鐘的「引擎」：掛一次（app/_layout.tsx，DataProvider＋ToastProvider 裡），不畫任何東西。
 *
 * - 看我的計時（state.sessions）＋番茄鐘狀態：到點就轉換（專注到 → 暫停在那一刻；休息結束 → 自動開始下一輪或等使用者）。
 * - 不靠 setInterval 跑秒：算出「下一次轉換的時間」只設一個 setTimeout；App 回前景、計時被改、設定被改都重算。
 *   App 在背景（JS 停了）錯過的轉換，回來時 advance() 依序補上，時間算在該發生的那一刻（pauseTimer(at)／resumeTimer(at)）。
 * - 本機通知：計劃一變就重排（notify.ts）；App 在前景時改用 Toast＋觸感（成功＋再一下），通知本身從 App 內橫幅攔掉。
 * - 計時結束（session 不見了）→ 取消通知、清掉舊狀態。
 */
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { getActiveSession, getTask } from "@paipai/core/selectors";
import { useActions, useData } from "@/data/store";
import { useIncomingPush } from "@/features/push";
import { haptics } from "@/lib/haptics";
import { useToast } from "@/ui/Toast";
import { advance, nextTransitionAt, upcoming, type PomoEvent } from "./model";
import { POMO_KIND, cancelPomoNotifications, syncPomoNotifications } from "./notify";
import { pruneSessions, readSession, usePomoVersion, writeSession } from "./store";
import { pomoStateFor } from "./usePomodoro";
import { tr } from "@/i18n";

/** 回前景補算時，太久以前的事件不再跳 Toast（只說最後一件） */
const TOAST_FRESH_MS = 10 * 60_000;

function eventText(e: PomoEvent): string {
  if (e.kind === "workDone") return tr("pomodoro.roundDoneTakeMin", { round: e.round, brk: e.brk });
  return e.auto ? tr("pomodoro.breaksOverRoundStartsNow", { v: e.round + 1 }) : tr("pomodoro.breaksOverTapNextRound");
}

export function PomodoroDriver() {
  const session = useData((s) => (s.state ? (getActiveSession(s.state) ?? null) : null));
  const taskTitle = useData((s) => (s.state && session ? (getTask(s.state, session.taskId)?.title ?? tr("common.timer")) : tr("common.timer")));
  const offset = useData((s) => s.sync.clockOffsetMs);
  const signedIn = useData((s) => !!s.state?.currentUserId);
  const v = usePomoVersion();
  const actions = useActions();
  const toast = useToast();
  const fg = useForegroundTick();
  const latest = useRef({ session, offset, taskTitle });
  latest.current = { session, offset, taskTitle };

  // App 在前景時，番茄鐘的本機通知不要再變成 App 內橫幅（Toast 已經說了）
  useIncomingPush((p) => p.kind === POMO_KIND);

  useEffect(() => {
    if (!signedIn) {
      void cancelPomoNotifications();
      return;
    }
    if (!session) {
      void cancelPomoNotifications();
      pruneSessions(null);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;

    const run = () => {
      const { session: s, offset: off, taskTitle: title } = latest.current;
      if (!s) return;
      const now = Date.now() + off;
      // 第一次看到這段計時：存下初始狀態（任務記住的是番茄 → 從這裡開始第 1 輪）
      const cur = pomoStateFor(s, off);
      if (!readSession(s.id) && cur.mode === "pomo") writeSession(cur);
      const r = advance(cur, s, now);
      if (r.ops.length || r.events.length || JSON.stringify(r.st) !== JSON.stringify(cur)) {
        // 先存狀態再動計時器：計時器一改就會重跑這裡，那時已經是新狀態、不會再轉一次
        writeSession(r.st);
        for (const op of r.ops) {
          const at = new Date(op.at).toISOString();
          if (op.kind === "pause") actions.pauseTimer(at);
          else actions.resumeTimer(at);
        }
        const last = r.events[r.events.length - 1];
        if (last && AppState.currentState === "active" && now - last.at < TOAST_FRESH_MS) {
          haptics.success();
          setTimeout(haptics.medium, 260);
          toast(eventText(last));
        }
        return; // 存檔／計時器變動會觸發下一次 effect
      }
      void syncPomoNotifications(upcoming(cur, s, now), title, off);
      const next = nextTransitionAt(cur, s);
      if (next !== null) timer = setTimeout(run, Math.max(50, Math.min(next - now + 40, 2 ** 31 - 1)));
    };
    run();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [signedIn, session, offset, taskTitle, v, fg, actions, toast]);

  useEffect(() => {
    if (session) pruneSessions(session.id);
  }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

/** App 回前景時 +1（重新算錯過的轉換、重排通知） */
function useForegroundTick(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") setN((x) => x + 1);
    });
    return () => sub.remove();
  }, []);
  return n;
}
