"use client";

import { Pause, Play, Square } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { formatMinutes, formatStopwatch } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { getActiveSession, getRoom, getTask, sessionElapsedSeconds } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";

/**
 * 我有進行中的計時時，固定在底部導覽上方。在任何房間頁面都能暫停／結束。
 * 重新整理後仍會恢復（狀態存的是時間戳記）。
 */
export function ActiveTimerBar({ roomId }: { roomId: string }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const now = useNow(1000);
  const pathname = usePathname();
  const session = getActiveSession(state);
  // 任務頁本身已有完整計時區，同房間時不重複顯示
  if (!session || (session.roomId === roomId && pathname.endsWith("/tasks"))) return null;
  const task = getTask(state, session.taskId);
  const room = getRoom(state, session.roomId);
  const elapsed = sessionElapsedSeconds(session, now);
  const running = session.status === "running";
  const otherRoom = session.roomId !== roomId;

  const finish = () => {
    const r = actions.finishTimer();
    if (r.ok) toast(`已記錄 ${formatMinutes(r.minutes ?? 0)}，船又往前了一點`, "success");
    else toast(r.error, "error");
  };

  return (
    <div className="mx-auto max-w-lg px-3 pb-2">
      <div className="flex items-center gap-3 rounded-2xl bg-sea-600 px-4 py-2.5 text-white shadow-lg">
        <Link href={`/r/${session.roomId}/tasks`} className="min-w-0 flex-1">
          <div className="truncate text-xs text-sea-100">
            {running ? "前進中" : "暫停"} · {task?.title}
            {otherRoom && room ? `（${room.name}）` : ""}
          </div>
          <div className="tabular text-lg font-semibold leading-tight">{formatStopwatch(elapsed)}</div>
        </Link>
        <button
          type="button"
          onClick={() => (running ? actions.pauseTimer() : actions.resumeTimer())}
          aria-label={running ? "暫停" : "繼續"}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 transition-transform hover:bg-white/25 active:scale-95"
        >
          {running ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          type="button"
          onClick={finish}
          aria-label="結束並儲存"
          className="flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-sea-700 transition-transform hover:bg-sea-50 active:scale-95"
        >
          <Square size={14} fill="currentColor" />
          結束
        </button>
      </div>
    </div>
  );
}
