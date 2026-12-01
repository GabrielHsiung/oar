"use client";

import { PenLine, Pause, Play, Square } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { formatMinutes, formatPercent, formatStopwatch } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { getActiveSession, getTask, personalTarget, sessionElapsedSeconds, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task, TaskSession } from "@/lib/types";
import { ConfirmSheet } from "./ConfirmSheet";
import { ManualTimeSheet } from "./ManualTimeSheet";
import { RecordRow } from "./RecordRow";
import { TaskBlock } from "./TaskBlock";

/** D-1 時間型任務：一鍵開始、暫停／繼續、結束、取消、分段紀錄；D-2 手動補登 */
export function TimeTask({ room, task, readOnly }: { room: Room; task: Task; readOnly: boolean }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const [manualOpen, setManualOpen] = useState(false);

  const me = state.currentUserId;
  const p = taskDayProgress(state, task, me);
  const session = getActiveSession(state);
  const mine = session?.taskId === task.id ? session : undefined;
  const other = session && !mine ? getTask(state, session.taskId) : undefined;
  const records = [...p.records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  /** 存下 minutes 後，若剛好跨過目標給明確的完成回饋 */
  const announce = (minutes: number, verb: string) => {
    const reached = p.target > 0 && p.value < p.target && p.value + minutes >= p.target;
    toast(reached ? `${verb} ${formatMinutes(minutes)}，今天的目標完成了` : `${verb} ${formatMinutes(minutes)}`, "success");
  };

  const start = () => {
    const r = actions.startTimer(room.id, task.id);
    if (!r.ok) toast(r.error, "error");
  };

  return (
    <TaskBlock
      task={task}
      value={p.value}
      target={p.target}
      ratio={p.ratio}
      done={p.done}
      personalGoal={personalTarget(state, task, me) !== task.targetValue}
    >
      {!readOnly &&
        (mine ? (
          <TimerPanel session={mine} recorded={p.value} target={p.target} onFinished={(m) => announce(m, "已記錄")} />
        ) : (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Button size="lg" className="flex-1" onClick={start} aria-describedby={other ? `busy-${task.id}` : undefined}>
                <Play size={20} fill="currentColor" />
                開始
              </Button>
              <Button size="lg" variant="secondary" onClick={() => setManualOpen(true)}>
                <PenLine size={18} />
                手動補登
              </Button>
            </div>
            {other && (
              <p id={`busy-${task.id}`} className="text-[13px] text-ink-500">
                「{other.title}」正在計時，結束後才能開始這個。
              </p>
            )}
          </div>
        ))}

      {mine && !readOnly && (
        <div className="mt-2 text-right">
          <button type="button" onClick={() => setManualOpen(true)} className="inline-flex items-center gap-1 text-[13px] text-sea-600 hover:underline">
            <PenLine size={14} />
            手動補登
          </button>
        </div>
      )}

      <div className="mt-4">
        <h3 className="text-[13px] font-medium text-ink-500">今天的紀錄</h3>
        {records.length === 0 ? (
          <p className="py-2 text-[13px] text-ink-500">還沒有紀錄。{readOnly ? "" : "按「開始」就會計時，可以分段累積。"}</p>
        ) : (
          <ul className="divide-y divide-line">
            {records.map((r) => (
              <RecordRow key={r.id} createdAt={r.createdAt} source={r.recordSource} amount={formatMinutes(r.value)} note={r.note} />
            ))}
          </ul>
        )}
        <p className="tabular mt-1 border-t border-line pt-2 text-[13px] text-ink-700">
          今日總計 <span className="font-medium text-ink-900">{formatMinutes(p.value)}</span>
          {p.target > 0 && (
            <>
              ・目標 {formatMinutes(p.target)}・完成率 {formatPercent(p.ratio)}
            </>
          )}
        </p>
      </div>

      {!readOnly && (
        <ManualTimeSheet
          open={manualOpen}
          onClose={() => setManualOpen(false)}
          room={room}
          task={task}
          onSaved={(m) => announce(m, "已補登")}
        />
      )}
    </TaskBlock>
  );
}

/** 進行中的計時：大字碼錶，與底部 ActiveTimerBar 共用同一份 session */
function TimerPanel({
  session,
  recorded,
  target,
  onFinished,
}: {
  session: TaskSession;
  recorded: number;
  target: number;
  onFinished: (minutes: number) => void;
}) {
  const { actions } = usePrototype();
  const toast = useToast();
  const now = useNow(1000);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const running = session.status === "running";
  const elapsed = sessionElapsedSeconds(session, now);
  const withThis = recorded + elapsed / 60;

  const finish = () => {
    const r = actions.finishTimer();
    if (r.ok) onFinished(r.minutes ?? 0);
    else toast(r.error, "info");
  };

  return (
    <Panel tone="sea" className="text-center">
      <p className="text-[13px] text-sea-700">{running ? "計時中" : "已暫停"}</p>
      <p className="tabular mt-1 text-5xl font-semibold tracking-tight text-ink-900" aria-live="off">
        {formatStopwatch(elapsed)}
      </p>
      <p className="mt-1 text-[13px] text-ink-500">
        加上這次，今天共 {formatMinutes(withThis)}
        {target > 0 && withThis >= target && recorded < target ? "，已經達標了" : ""}
      </p>
      <div className="mt-4 flex gap-2">
        <Button
          size="lg"
          variant="secondary"
          className="flex-1"
          onClick={() => {
            const r = running ? actions.pauseTimer() : actions.resumeTimer();
            if (!r.ok) toast(r.error, "error");
          }}
        >
          {running ? <Pause size={18} /> : <Play size={18} />}
          {running ? "暫停" : "繼續"}
        </Button>
        <Button size="lg" className="flex-1" onClick={finish}>
          <Square size={16} fill="currentColor" />
          結束並記錄
        </Button>
      </div>
      <button type="button" onClick={() => setConfirmCancel(true)} className="mt-3 text-[13px] text-ink-500 hover:text-ink-700 hover:underline">
        取消這次計時
      </button>
      <ConfirmSheet
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="取消這次計時？"
        body={`已經計時的 ${formatStopwatch(elapsed)} 不會存成紀錄。`}
        confirmLabel="取消計時"
        onConfirm={() => {
          actions.cancelTimer();
          toast("已取消這次計時", "info");
        }}
      />
    </Panel>
  );
}
