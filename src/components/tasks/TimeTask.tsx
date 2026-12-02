"use client";

import { CircleCheck, ClockPlus, Coffee, History, Maximize2, NotebookPen, Pause, Play, Square, Timer, X } from "lucide-react";
import { useState } from "react";
import { FinishSheet } from "@/components/timer/FinishSheet";
import { clearTimerLocal } from "@/components/timer/local";
import { TimerScene } from "@/components/timer/TimerScene";
import { pomoLabel, usePomodoro } from "@/components/timer/usePomodoro";
import { Pill } from "@/components/ui/App";
import { useToast } from "@/components/ui/Toast";
import { todayKey } from "@/lib/dates";
import { formatMinutes, formatStopwatch } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { getActiveSession, getTask, sessionElapsedSeconds, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room, Task, TaskRecord, TaskSession } from "@/lib/types";
import { useCelebrateArm } from "./celebration";
import { ConfirmSheet } from "./ConfirmSheet";
import { FocusOverlay } from "./FocusOverlay";
import { ManualTimeSheet } from "./ManualTimeSheet";
import { RecordEditSheet } from "./RecordEditSheet";
import { RecordRow, RecordsToggle } from "./RecordRow";
import { RoundButton, TaskCard } from "./TaskCard";

/**
 * D-1 時間型任務：一鍵開始、暫停／繼續、結束、取消、分段紀錄、專注模式；D-2 手動補登。
 * v4：date 是選到的那一天；計時器只能在今天用，過去的日期改成「補登時間」。
 */
export function TimeTask({ room, task, readOnly, date = todayKey() }: { room: Room; task: Task; readOnly: boolean; date?: DateKey }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const arm = useCelebrateArm();
  const isToday = date === todayKey();
  const [manualOpen, setManualOpen] = useState(false);
  const [listOpen, setListOpen] = useState(readOnly);
  const [focus, setFocus] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const me = state.currentUserId;
  const p = taskDayProgress(state, task, me, date);
  const session = getActiveSession(state);
  const mine = !readOnly && isToday && session?.taskId === task.id ? session : undefined;
  const other = session && session.taskId !== task.id ? getTask(state, session.taskId) : undefined;
  const records = [...p.records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const listId = `records-${task.id}`;
  const editing = editingId ? state.records.find((r) => r.id === editingId) : undefined;

  /** 存下 minutes 後的回饋（剛好達標的煙火由 CelebrationScope 負責） */
  const announce = (minutes: number, verb: string) => {
    toast(`${verb} ${formatMinutes(minutes)}`, "success");
  };

  const start = () => {
    setFocus(false);
    const r = actions.startTimer(room.id, task.id);
    if (!r.ok) toast(r.error, "error");
  };

  const toggle = (
    <RecordsToggle
      id={listId}
      icon={History}
      count={records.length}
      total={records.length ? formatMinutes(p.value) : undefined}
      open={listOpen}
      onToggle={() => setListOpen((v) => !v)}
      onDark={Boolean(mine)}
    />
  );

  return (
    <TaskCard
      room={room}
      task={task}
      value={p.value}
      target={p.target}
      ratio={p.ratio}
      done={p.done}
      readOnly={readOnly}
      active={Boolean(mine)}
    >
      {mine ? (
        <ActiveTimer
          session={mine}
          room={room}
          task={task}
          recorded={p.value}
          target={p.target}
          onFinished={() => setListOpen(true)}
          onOpenFocus={() => setFocus(true)}
          focus={focus}
          onCloseFocus={() => setFocus(false)}
        />
      ) : null}

      <div className={mine ? "mt-4 flex items-center gap-2" : "flex items-center gap-2"}>
        <div className="min-w-0 flex-1">{records.length > 0 ? toggle : other && !readOnly && isToday ? <BusyPill title={other.title} id={task.id} /> : null}</div>
        {!readOnly && isToday && (
          <RoundButton
            icon={ClockPlus}
            label="補登時間"
            variant={mine ? "glass" : "soft"}
            onClick={() => setManualOpen(true)}
          />
        )}
        {!readOnly && !isToday && (
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex h-14 shrink-0 items-center gap-2 rounded-full bg-sea-500 pr-5 pl-4 text-[15px] font-semibold text-white shadow-[var(--shadow-card)] transition-transform active:scale-95"
          >
            <ClockPlus size={20} aria-hidden />
            補登時間
          </button>
        )}
        {!readOnly && isToday && !mine && (
          <RoundButton
            icon={Play}
            label={`開始計時：${task.title}`}
            size={56}
            variant="sea"
            fillIcon
            onClick={start}
            aria-describedby={other ? `busy-${task.id}` : undefined}
          />
        )}
      </div>
      {records.length > 0 && other && !readOnly && isToday && !mine && (
        <div className="mt-2">
          <BusyPill title={other.title} id={task.id} />
        </div>
      )}

      {listOpen && records.length > 0 && (
        <ul id={listId} className={mine ? "mt-2 divide-y divide-white/15" : "mt-2 divide-y divide-line"}>
          {records.map((r) => (
            <TimeRecord key={r.id} r={r} onDark={Boolean(mine)} onEdit={readOnly ? undefined : () => setEditingId(r.id)} />
          ))}
        </ul>
      )}
      {readOnly && records.length === 0 && (
        <p className="text-[13px] text-ink-500">
          <Timer size={14} className="mr-1 inline" aria-hidden />
          {isToday ? "今天" : "這天"}沒有紀錄
        </p>
      )}

      {!readOnly && (
        <ManualTimeSheet
          date={date}
          onBeforeSave={arm}
          open={manualOpen}
          onClose={() => setManualOpen(false)}
          room={room}
          task={task}
          onSaved={(m) => {
            announce(m, "已補登");
            setListOpen(true);
          }}
        />
      )}
      {!readOnly && (
        <>
          <RecordEditSheet open={editing !== undefined} onClose={() => setEditingId(null)} record={editing} task={task} />
        </>
      )}
    </TaskCard>
  );
}

function BusyPill({ title, id }: { title: string; id: string }) {
  return (
    <Pill icon={Timer} tone="sun" className="max-w-full">
      <span id={`busy-${id}`} className="truncate">
        {title} 前進中
      </span>
    </Pill>
  );
}

function TimeRecord({ r, onDark, onEdit }: { r: TaskRecord; onDark: boolean; onEdit?: () => void }) {
  return (
    <RecordRow
      icon={Timer}
      createdAt={r.createdAt}
      source={r.recordSource}
      amount={formatMinutes(r.value)}
      note={r.note}
      photo={r.photo}
      onEdit={onEdit}
      onDark={onDark}
    />
  );
}

/**
 * 進行中的計時：依房間封面的小動畫、大字碼錶（點了開專注模式）、暫停／繼續、結束、取消。
 * 結束 → 「記一下這段」sheet（備註／照片／私人心得／也算進其他任務），按存下才結算。
 * 暫停時多一顆「寫備註」。
 */
function ActiveTimer({
  session,
  room,
  task,
  recorded,
  target,
  onFinished,
  onOpenFocus,
  focus,
  onCloseFocus,
}: {
  session: TaskSession;
  room: Room;
  task: Task;
  recorded: number;
  target: number;
  onFinished: (minutes: number) => void;
  onOpenFocus: () => void;
  focus: boolean;
  onCloseFocus: () => void;
}) {
  const { actions } = usePrototype();
  const toast = useToast();
  const now = useNow(1000);
  const pomo = usePomodoro(session, now);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [sheet, setSheet] = useState<"finish" | "note" | null>(null);
  const running = session.status === "running";
  const elapsed = sessionElapsedSeconds(session, now);
  const withThis = recorded + elapsed / 60;
  const reachedNow = target > 0 && withThis >= target && recorded < target;
  const pomoText = pomoLabel(pomo);
  const resting = pomo.active && pomo.state.phase !== "work";

  const pauseOrResume = () => {
    const r = running ? actions.pauseTimer() : actions.resumeTimer();
    if (!r.ok) toast(r.error, "error");
  };

  return (
    <div className="text-center">
      <button
        type="button"
        onClick={onOpenFocus}
        aria-label={`專注模式，已前進 ${formatStopwatch(elapsed)}`}
        className="group mx-auto flex w-full flex-col items-center rounded-3xl px-4 py-1 transition-transform active:scale-[0.98]"
      >
        <TimerScene cover={room.cover} running={running} height={112} className="mb-1" />
        <span className="flex items-center gap-1.5 text-[12px] font-medium text-sea-100">
          {resting ? <Coffee size={12} aria-hidden /> : running ? <span className="h-2 w-2 rounded-full bg-white" aria-hidden /> : <Pause size={12} aria-hidden />}
          {pomoText ?? (running ? "前進中" : "暫停")}
          <Maximize2 size={12} aria-hidden className="opacity-70" />
        </span>
        <span className="tabular mt-1 text-[52px] leading-none font-bold tracking-tight text-white" aria-hidden>
          {formatStopwatch(elapsed)}
        </span>
      </button>
      <div className="mt-2 flex justify-center">
        <Pill icon={reachedNow ? CircleCheck : Timer} tone="sea" className="bg-white/20 text-white">
          <span className="tabular">今日 {formatMinutes(withThis)}</span>
          {reachedNow && <span className="sr-only">，已經達標</span>}
        </Pill>
      </div>

      <div className="mt-4 flex items-center justify-center gap-5">
        <RoundButton icon={X} label="取消這次計時" variant="glass" onClick={() => setConfirmCancel(true)} />
        <RoundButton icon={running ? Pause : Play} label={running ? "暫停" : "繼續"} size={56} variant="glass" fillIcon onClick={pauseOrResume} />
        <RoundButton icon={Square} label="結束並記錄" size={64} variant="white" fillIcon iconSize={22} onClick={() => setSheet("finish")} />
      </div>
      {!running && (
        <button
          type="button"
          onClick={() => setSheet("note")}
          className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-4 text-[14px] font-medium text-white transition-transform active:scale-95"
        >
          <NotebookPen size={16} aria-hidden />
          寫備註
        </button>
      )}

      <ConfirmSheet
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="取消這次計時？"
        body={`${formatStopwatch(elapsed)} 不會存成紀錄。`}
        confirmLabel="取消計時"
        onConfirm={() => {
          clearTimerLocal(session.id);
          actions.cancelTimer();
          onCloseFocus();
          toast("已取消這次計時", "info");
        }}
      />

      <FinishSheet
        open={sheet !== null}
        mode={sheet ?? "finish"}
        onClose={() => setSheet(null)}
        onFinished={(m) => {
          onCloseFocus();
          onFinished(m);
        }}
      />

      {focus && (
        <FocusOverlay
          title={task.title}
          cover={room.cover}
          session={session}
          recorded={recorded}
          target={target}
          onPauseResume={pauseOrResume}
          onFinish={() => setSheet("finish")}
          onNote={() => setSheet("note")}
          onClose={onCloseFocus}
        />
      )}
    </div>
  );
}
