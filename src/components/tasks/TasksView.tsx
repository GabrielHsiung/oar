"use client";

import { CalendarCheck, CalendarOff, ChevronDown, CircleCheck, Eye, Hourglass, Lock, Moon, Plus, UserRound, Users } from "lucide-react";
import { useState } from "react";
import { AppBar, Card, IconTile, Pill, ProgressRing } from "@/components/ui/App";
import { Page, PrototypeBadge } from "@/components/ui/Layout";
import { formatDateLong, fromDateKey, todayKey } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/cn";
import { dayStatus, getMyTasks, getRoom, isAdmin, isScheduledOn, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room, Task } from "@/lib/types";
import { CelebrationScope } from "./celebration";
import { ChecklistTask } from "./ChecklistTask";
import { DayHeading, DayStrip, dayNumber, defaultDay, journeyDays } from "./DayStrip";
import { FreeTask } from "./FreeTask";
import { PlanImportSheet } from "./PlanImportSheet";
import { QuantityTask } from "./QuantityTask";
import { RestDayToggle, useResting } from "./RestDayToggle";
import { SimpleCheckTask } from "./SimpleCheckTask";
import { TaskFormSheet } from "./TaskFormSheet";
import { TimeTask } from "./TimeTask";

function TaskItem({ room, task, readOnly: ended, date, future }: { room: Room; task: Task; readOnly: boolean; date: DateKey; future: boolean }) {
  if (task.trackingType === "checklist") return <ChecklistTask room={room} task={task} readOnly={ended} date={date} future={future} />;
  // 未來的日子只能預覽：不能記錄、計時、打勾
  const readOnly = ended || future;
  if (task.simpleCheck && task.trackingType !== "free") {
    return <SimpleCheckTask room={room} task={task} readOnly={readOnly} date={date} />;
  }
  switch (task.trackingType) {
    case "time":
      return <TimeTask room={room} task={task} readOnly={readOnly} date={date} />;
    case "quantity":
      return <QuantityTask room={room} task={task} readOnly={readOnly} date={date} />;
    case "free":
      return <FreeTask room={room} task={task} readOnly={readOnly} date={date} />;
  }
}

/** 小小的分組標題（大家的／我的）：安靜，不搶任務卡 */
function GroupLabel({ icon: Icon, children }: { icon: typeof Users; children: React.ReactNode }) {
  return (
    <h3 className="mt-4 mb-2 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-ink-500">
      <Icon size={15} aria-hidden />
      {children}
    </h3>
  );
}

/**
 * 任務頁（PRD §12.2）。v10.1：
 * - 選的那天只有一張清單「今天要做」，安靜地分成「大家的」（共同任務）和「我的」（公開＋私人小任務）。
 * - 只排在某天的任務（onlyDate）就跟其他任務一起出現在那天，不另外分區、不標「只有 M/D」。
 * - 一個入口「＋ 加任務」（我的最後一列）；房主在表單裡多一個「給大家」。
 * - 不顯示「錯過 n 天」。
 */
export function TasksView({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const resting = useResting(roomId);
  const [addOpen, setAddOpen] = useState(false);
  const today = todayKey();
  /** 選的日期；null＝今天（跨午夜時自動跟著換） */
  const [picked, setPicked] = useState<DateKey | null>(null);
  const [offOpen, setOffOpen] = useState(false);
  /** 剛建立的「每日計畫」任務：建好後直接打開排計畫 */
  const [planFor, setPlanFor] = useState<{ title: string; since: string } | null>(null);
  const room = getRoom(state, roomId);
  if (!room) return null;

  const days = journeyDays(room, today);
  const date = picked && days.includes(picked) ? picked : defaultDay(days, today);
  const isToday = date === today;
  const future = date > today;
  const pick = (d: DateKey) => setPicked(d === today ? null : d);
  const me = state.currentUserId;
  const tasks = getMyTasks(state, roomId, me);
  const scheduled = (t: Task) => isScheduledOn({ ...t, scheduleDays: t.scheduleDays ?? [] }, date);
  /** 這天要做的：先排這天才有的（像課表），再排固定的；同一組內照建立順序 */
  const byDay = (a: Task, b: Task) => Number(Boolean(b.onlyDate)) - Number(Boolean(a.onlyDate));
  const shared = tasks.filter((t) => t.ownerId === null && scheduled(t)).sort(byDay);
  const sharedAny = tasks.some((t) => t.ownerId === null);
  const mine = tasks.filter((t) => t.ownerId === me && scheduled(t)).sort(byDay);
  /** 這天沒排到的固定任務：收進最下面的摺疊區，不算進度（只排在別天的任務不放這裡） */
  const off = tasks.filter((t) => !t.onlyDate && !scheduled(t));
  const progress = tasks.map((t) => taskDayProgress(state, t, me, date));
  /** 該做的任務（排到這天、有目標）；跟連續天數、團隊看板同一套算法 */
  const status = dayStatus(state, roomId, me, date);
  const restedThatDay = state.members.find((m) => m.roomId === roomId && m.userId === me)?.restDates.includes(date) ?? false;
  const dayLabel = isToday ? "今日" : "當天";
  const pickedDate = fromDateKey(date);
  const doneCount = status.doneCount;
  const totalCount = status.total;
  const minutes = progress.filter((p) => p.task.trackingType === "time").reduce((acc, p) => acc + p.value, 0);
  const allDone = status.allDone;
  const offWord = isToday ? "今天" : "這天";
  const readOnly = room.status === "ended";
  const admin = isAdmin(state, roomId, me);
  const listTitle = isToday ? "今天要做" : future ? "這天要做" : "這天做的事";
  const planTask = planFor
    ? state.tasks
        .filter((t) => t.roomId === roomId && t.title === planFor.title.trim() && t.createdBy === me && t.createdAt >= planFor.since)
        .at(-1) ?? null
    : null;

  const barActions = !isToday && days.includes(today) ? (
    <button
      type="button"
      onClick={() => setPicked(null)}
      className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-sea-500 pr-4 pl-3 text-[14px] font-semibold text-white shadow-[var(--shadow-card)] transition-transform active:scale-95"
    >
      <CalendarCheck size={18} aria-hidden />
      回到今天
    </button>
  ) : (
    !readOnly && <RestDayToggle roomId={roomId} />
  );

  const list = (xs: Task[]) => (
    <div className="space-y-3">
      {xs.map((task) => (
        <TaskItem key={`${task.id}-${date}`} room={room} task={task} readOnly={readOnly} date={date} future={future} />
      ))}
    </div>
  );

  return (
    <CelebrationScope roomId={roomId} date={date}>
      <Page>
        <AppBar
          title={isToday ? "今天" : `${pickedDate.getMonth() + 1} 月 ${pickedDate.getDate()} 日`}
          subtitle={
            <span className="inline-flex items-center gap-1.5">
              {isToday ? formatDateLong(today) : `第 ${dayNumber(room, date)} 天・${future ? "先排排看" : "回頭看看"}`}
              <PrototypeBadge />
            </span>
          }
          actions={barActions}
        />

        <DayStrip room={room} today={today} value={date} onChange={pick} />
        <DayHeading room={room} today={today} value={date} />

        {future && !readOnly && (
          <p className="mb-3 flex items-center gap-2 rounded-2xl bg-sand-100 px-3.5 py-3 text-[14px] text-ink-700">
            <Eye size={18} aria-hidden className="shrink-0 text-ink-500" />
            還沒到這天，可以先把要做的事排進來
          </p>
        )}

        {(readOnly || (isToday ? resting : restedThatDay)) && (
          <div className="mb-3 flex flex-wrap gap-2">
            {readOnly && (
              <Pill icon={Lock} tone="sand">
                旅程已結束
              </Pill>
            )}
            {(isToday ? resting : restedThatDay) && !readOnly && (
              <Pill icon={Moon} tone="sun">
                休息日
              </Pill>
            )}
          </div>
        )}

        {tasks.length > 0 && (
          /* 摘要卡：這天整體完成 */
          <Card className="flex items-center gap-5">
            <ProgressRing
              ratio={totalCount ? doneCount / totalCount : status.anyActivity ? 1 : 0}
              size={96}
              stroke={9}
              tone="leaf"
              label={totalCount ? `${dayLabel}完成 ${doneCount} / ${totalCount} 個該做的任務` : `${dayLabel}沒有排定的任務`}
            >
              {totalCount ? (
                <span className="tabular text-[22px] font-bold text-ink-900">
                  {doneCount}
                  <span className="text-[15px] font-semibold text-ink-500">/{totalCount}</span>
                </span>
              ) : (
                <Moon size={26} className="text-sun-700" aria-hidden />
              )}
            </ProgressRing>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-center gap-2.5">
                <IconTile icon={CircleCheck} tone="leaf" size="sm" />
                <div className="min-w-0">
                  <p className="tabular text-[17px] leading-tight font-bold text-ink-900">
                    {allDone ? "全部完成" : totalCount ? `${doneCount} 完成` : "沒有排定"}
                  </p>
                  <p className="text-[11px] text-ink-500">{dayLabel}該做的任務</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <IconTile icon={Hourglass} tone="sea" size="sm" />
                <div className="min-w-0">
                  <p className="tabular text-[17px] leading-tight font-bold text-ink-900">{formatMinutes(minutes)}</p>
                  <p className="text-[11px] text-ink-500">{dayLabel}時間</p>
                </div>
              </div>
            </div>
          </Card>
        )}

        <h2 className="mt-6 px-1 text-[17px] font-bold text-ink-900">{listTitle}</h2>

        {/* 大家的（共同任務） */}
        <GroupLabel icon={Users}>大家的</GroupLabel>
        {shared.length > 0 ? (
          list(shared)
        ) : (
          <p className="px-1 text-[13px] text-ink-500">
            {sharedAny ? `${offWord}沒有排大家的任務` : admin && !readOnly ? "還沒有共同任務，按下面「加任務」選「給大家」" : "還沒有共同任務，等房主設定"}
          </p>
        )}

        {/* 我的（公開＋私人） */}
        <GroupLabel icon={UserRound}>我的</GroupLabel>
        {mine.length > 0 && list(mine)}
        {mine.length === 0 && readOnly && <p className="px-1 text-[13px] text-ink-500">{offWord}沒有自己的任務</p>}
        {!readOnly && (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className={cn(
              "flex h-14 w-full items-center gap-3 rounded-3xl border-2 border-dashed border-sea-200 bg-white/60 px-4 text-left transition-transform active:scale-[0.98]",
              mine.length > 0 && "mt-3",
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sea-500 text-white" aria-hidden>
              <Plus size={18} strokeWidth={2.6} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-ink-900">加任務</span>
              <span className="block truncate text-[12px] text-ink-500">
                {mine.length === 0 ? `${offWord}想做的小事，公開或只給自己看都可以` : "公開或私人都可以"}
              </span>
            </span>
          </button>
        )}

        {off.length > 0 && (
          <div className="mt-8">
            <button
              type="button"
              aria-expanded={offOpen}
              aria-controls="off-tasks"
              onClick={() => setOffOpen((v) => !v)}
              className="flex h-14 w-full items-center gap-3 rounded-2xl bg-sand-100 px-4 text-left transition-transform active:scale-[0.98]"
            >
              <CalendarOff size={20} className="shrink-0 text-ink-500" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-ink-700">
                  {offWord}沒排的任務（{off.length}）
                </span>
                <span className="block text-[12px] text-ink-500">不算進{offWord}的進度，想做還是可以記</span>
              </span>
              <ChevronDown size={20} className={cn("shrink-0 text-ink-500 transition-transform", offOpen && "rotate-180")} aria-hidden />
            </button>
            {offOpen && (
              <div id="off-tasks" className="mt-3 opacity-90">
                {list(off)}
              </div>
            )}
          </div>
        )}

        {!readOnly && (
          <TaskFormSheet
            open={addOpen}
            onClose={() => setAddOpen(false)}
            room={room}
            personal
            presetDate={date}
            onPlanCreated={(title) => setPlanFor({ title, since: new Date(Date.now() - 1000).toISOString() })}
          />
        )}
        {!readOnly && (
          <PlanImportSheet open={planTask !== null} onClose={() => setPlanFor(null)} room={room} task={planTask} />
        )}
      </Page>
    </CelebrationScope>
  );
}
