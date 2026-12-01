"use client";

import { Lock } from "lucide-react";
import { Fragment } from "react";
import { Divider, EmptyState, Page, PageHeader, PrototypeBadge } from "@/components/ui/Layout";
import { formatDateLong, todayKey } from "@/lib/dates";
import { getRoom, getRoomTasks, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";
import { ChecklistTask } from "./ChecklistTask";
import { FreeTask } from "./FreeTask";
import { QuantityTask } from "./QuantityTask";
import { RestDayToggle } from "./RestDayToggle";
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

/** 我的任務（PRD §12.2） */
export function TasksView({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const room = getRoom(state, roomId);
  if (!room) return null;

  const today = todayKey();
  const tasks = getRoomTasks(state, roomId);
  const doneCount = tasks.filter((t) => taskDayProgress(state, t, state.currentUserId, today).done).length;
  const readOnly = room.status === "ended";

  return (
    <Page>
      <PageHeader title="我的任務" subtitle={`${formatDateLong(today)}・${room.name}`} right={<PrototypeBadge />} />

      {tasks.length > 0 && (
        <p className="text-[15px] text-ink-700">
          今天 {tasks.length} 個任務，完成 <span className="tabular font-semibold text-leaf-600">{doneCount}</span> 個
          {doneCount === tasks.length ? "，全部完成了" : ""}
        </p>
      )}

      {readOnly && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-sand-100 px-3 py-2 text-[13px] text-ink-700">
          <Lock size={16} className="shrink-0" aria-hidden />
          這段旅程已經結束，這裡只能檢視紀錄。
        </p>
      )}

      {tasks.length === 0 ? (
        <EmptyState title="這個房間還沒有任務" body="請房間管理員先設定每日任務。" />
      ) : (
        tasks.map((task, i) => (
          <Fragment key={task.id}>
            {i > 0 && <Divider />}
            <TaskItem room={room} task={task} readOnly={readOnly} />
          </Fragment>
        ))
      )}

      {!readOnly && (
        <>
          <Divider />
          <RestDayToggle roomId={roomId} />
        </>
      )}
    </Page>
  );
}
