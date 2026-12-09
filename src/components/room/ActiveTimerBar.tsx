"use client";

import { Coffee, NotebookPen, Pause, Play, Square } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { FinishSheet } from "@/components/timer/FinishSheet";
import { OngoingNotification } from "@/components/timer/OngoingNotification";
import { pomoLabel, usePomodoro } from "@/components/timer/usePomodoro";
import { useToast } from "@/components/ui/Toast";
import { formatStopwatch } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { getActiveSession, getRoom, getTask, sessionElapsedSeconds } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { TaskSession } from "@/lib/types";

/**
 * 我有進行中的計時時，固定在底部導覽上方。在任何房間頁面都能暫停／結束（結束會打開「記一下這段」）。
 * 重新整理後仍會恢復（狀態存的是時間戳記）。也負責番茄鐘自動暫停與常駐通知（不在任務頁時也有效）。
 */
export function ActiveTimerBar({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const session = getActiveSession(state);
  // 沒有進行中的計時就不要每秒重畫（以前沒計時也每秒 tick 一次）
  // 常駐通知放固定位置：計時結束時它才看得到「從有到沒有」並關掉通知
  return (
    <>
      <OngoingNotification />
      {session && <TickingBar key={session.id} roomId={roomId} session={session} />}
    </>
  );
}

function TickingBar({ roomId, session }: { roomId: string; session: TaskSession }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const now = useNow(1000);
  const pathname = usePathname();
  const pomo = usePomodoro(session, now);
  const [sheet, setSheet] = useState<"finish" | "note" | null>(null);
  const hidden = session.roomId === roomId && pathname.endsWith("/tasks");

  if (hidden) return null;

  const task = getTask(state, session.taskId);
  const room = getRoom(state, session.roomId);
  const elapsed = sessionElapsedSeconds(session, now);
  const running = session.status === "running";
  const otherRoom = session.roomId !== roomId;
  const pomoText = pomoLabel(pomo);
  const resting = pomo.active && pomo.state.phase !== "work";

  const pauseOrResume = () => {
    const r = resting ? pomo.nextRound() : running ? actions.pauseTimer() : actions.resumeTimer();
    if (!r.ok) toast(r.error, "error");
  };

  return (
    <div className="mx-auto max-w-lg px-3 pb-2">
      <div className="flex items-center gap-2 rounded-2xl bg-sea-600 py-2.5 pr-2.5 pl-4 text-white shadow-lg">
        <Link href={`/r/${session.roomId}/tasks`} className="min-w-0 flex-1">
          <div className="flex items-center gap-1 truncate text-xs text-sea-100">
            {resting && <Coffee size={12} aria-hidden className="shrink-0" />}
            <span className="truncate">
              {pomoText ?? (running ? "前進中" : "暫停")} · {task?.title}
              {otherRoom && room ? `（${room.name}）` : ""}
            </span>
          </div>
          <div className="tabular text-lg leading-tight font-semibold">{formatStopwatch(elapsed)}</div>
        </Link>
        {!running && (
          <button
            type="button"
            onClick={() => setSheet("note")}
            aria-label="寫備註"
            title="寫備註"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 transition-transform hover:bg-white/25 active:scale-95"
          >
            <NotebookPen size={18} />
          </button>
        )}
        <button
          type="button"
          onClick={pauseOrResume}
          aria-label={resting ? "繼續下一輪" : running ? "暫停" : "繼續"}
          title={resting ? "繼續下一輪" : running ? "暫停" : "繼續"}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 transition-transform hover:bg-white/25 active:scale-95"
        >
          {running ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          type="button"
          onClick={() => setSheet("finish")}
          aria-label="結束並記錄"
          className="flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-sea-700 transition-transform hover:bg-sea-50 active:scale-95"
        >
          <Square size={14} fill="currentColor" />
          結束
        </button>
      </div>
      <FinishSheet open={sheet !== null} mode={sheet ?? "finish"} onClose={() => setSheet(null)} />
    </div>
  );
}
