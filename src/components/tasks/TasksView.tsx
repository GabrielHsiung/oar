"use client";

import { CircleCheck, Hourglass, ListChecks, Lock, Moon } from "lucide-react";
import { AppBar, Card, IconTile, Pill, ProgressRing } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { formatDateLong, todayKey } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { getRoom, getRoomTasks, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
import { ChecklistTask } from "./ChecklistTask";
import { FreeTask } from "./FreeTask";
import { QuantityTask } from "./QuantityTask";
import { RestDayToggle, useResting } from "./RestDayToggle";
import { TimeTask } from "./TimeTask";

function TaskItem({ room, task, readOnly }: { room: Room; task: Task; readOnly: boolean }) {
  switch (task.trackingType) {
    case "time":
      return <TimeTask room={room} task={task} readOnly={readOnly} />;
    case "quantity":
      return <QuantityTask room={room} task={task} readOnly={readOnly} />;
    case "checklist":
      return <ChecklistTask room={room} task={task} readOnly={readOnly} />;
    case "free":
      return <FreeTask room={room} task={task} readOnly={readOnly} />;
  }
}

/** 我的任務（PRD §12.2）— Design v2：AppBar、摘要圓環、每個任務一張卡 */
export function TasksView({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const resting = useResting(roomId);
  const room = getRoom(state, roomId);
  if (!room) return null;

  const today = todayKey();
  const me = state.currentUserId;
  const tasks = getRoomTasks(state, roomId);
  const progress = tasks.map((t) => taskDayProgress(state, t, me, today));
  const doneCount = progress.filter((p) => p.done).length;
  const minutes = progress.filter((p) => p.task.trackingType === "time").reduce((acc, p) => acc + p.value, 0);
  const allDone = tasks.length > 0 && doneCount === tasks.length;
  const readOnly = room.status === "ended";

  return (
    <Page>
      <AppBar
        title="今天"
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            {formatDateLong(today)}
            <PrototypeBadge />
          </span>
        }
        actions={!readOnly && <RestDayToggle roomId={roomId} />}
      />

      {(readOnly || resting) && (
        <div className="mb-3 flex flex-wrap gap-2">
          {readOnly && (
            <Pill icon={Lock} tone="sand">
              旅程已結束
            </Pill>
          )}
          {resting && !readOnly && (
            <Pill icon={Moon} tone="sun">
              休息日
            </Pill>
          )}
        </div>
      )}

      {tasks.length === 0 ? (
        <Card className="flex flex-col items-center py-10 text-center">
          <IconTile icon={ListChecks} tone="sand" size="xl" />
          <p className="mt-3 text-[15px] font-semibold text-ink-900">還沒有任務</p>
          <p className="mt-0.5 text-[13px] text-ink-500">等管理員設定</p>
        </Card>
      ) : (
        <>
          {/* 摘要卡：今日整體完成 */}
          <Card className="flex items-center gap-5">
            <ProgressRing
              ratio={doneCount / tasks.length}
              size={96}
              stroke={9}
              tone="leaf"
              label={`今日完成 ${doneCount} / ${tasks.length} 個任務`}
            >
              <span className="tabular text-[22px] font-bold text-ink-900">
                {doneCount}
                <span className="text-[15px] font-semibold text-ink-500">/{tasks.length}</span>
              </span>
            </ProgressRing>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-center gap-2.5">
                <IconTile icon={CircleCheck} tone="leaf" size="sm" />
                <div className="min-w-0">
                  <p className="tabular text-[17px] leading-tight font-bold text-ink-900">{allDone ? "全部完成" : `${doneCount} 完成`}</p>
                  <p className="text-[11px] text-ink-500">今日任務</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <IconTile icon={Hourglass} tone="sea" size="sm" />
                <div className="min-w-0">
                  <p className="tabular text-[17px] leading-tight font-bold text-ink-900">{formatMinutes(minutes)}</p>
                  <p className="text-[11px] text-ink-500">今日時間</p>
                </div>
              </div>
            </div>
          </Card>

          <div className="mt-3 space-y-3">
            {tasks.map((task) => (
              <TaskItem key={task.id} room={room} task={task} readOnly={readOnly} />
            ))}
          </div>
        </>
      )}
    </Page>
  );
}
