"use client";

import { CalendarCheck, CalendarClock, CalendarOff, CalendarPlus, ChevronDown, CircleCheck, Eye, Hourglass, ListChecks, Lock, Moon, Plus, UserRound, Users } from "lucide-react";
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
import { shortDate } from "./SchedulePicker";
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

/** 區塊標題：圖示＋文字＋數量 */
function GroupTitle({ icon: Icon, children, count }: { icon: typeof Users; children: React.ReactNode; count: number }) {
  return (
    <h2 className="mt-6 mb-2.5 flex items-center gap-2 px-1 text-[17px] font-bold text-ink-900">
      <Icon size={18} className="text-ink-500" aria-hidden />
      {children}
      {count > 0 && <span className="tabular text-[13px] font-semibold text-ink-300">{count}</span>}
    </h2>
  );
}

/**
 * 我的任務（PRD §12.2）— Design v2：AppBar、摘要圓環、每個任務一張卡。
 * v3：共同任務＋我的小任務兩區；房主可加共同任務，每個人都可以加自己的小任務。
 */
export function TasksView({ roomId }: { roomId: string }) {
  const { state } = usePrototype();
  const resting = useResting(roomId);
  /** 新增任務的表單：personal＝我的小任務；date＝預設「只有這天」 */
  const [adding, setAddingRaw] = useState<{ personal: boolean; date?: DateKey }>({ personal: true });
  const [addOpen, setAddOpen] = useState(false);
  const setAdding = (x: { personal: boolean; date?: DateKey }) => {
    setAddingRaw(x);
    setAddOpen(true);
  };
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
  /** 只有這天的任務（課表）：自成一區，放最上面 */
  const dayOnly = tasks.filter((t) => t.onlyDate === date);
  const shared = tasks.filter((t) => t.ownerId === null && !t.onlyDate && scheduled(t));
  const sharedCount = tasks.filter((t) => t.ownerId === null && !t.onlyDate).length;
  const mine = tasks.filter((t) => t.ownerId === me && !t.onlyDate && scheduled(t));
  /** 這天沒排到的任務：收進最下面的摺疊區，不算進度（只有別天的任務不放這裡，只在那天出現） */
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
    !readOnly && (
      <>
        {admin && (
          <button
            type="button"
            onClick={() => setAdding({ personal: false })}
            aria-label="新增共同任務"
            className="inline-flex h-12 shrink-0 items-center gap-1 rounded-full bg-sea-500 pr-4 pl-3 text-[14px] font-semibold text-white shadow-[var(--shadow-card)] transition-transform active:scale-95"
          >
            <Plus size={18} strokeWidth={2.6} aria-hidden />
            共同任務
          </button>
        )}
        <RestDayToggle roomId={roomId} />
      </>
    )
  );

  return (
    <CelebrationScope roomId={roomId} date={date}>
      <Page>
        <AppBar
          title={isToday ? "今天" : `${pickedDate.getMonth() + 1} 月 ${pickedDate.getDate()} 日`}
          subtitle={
            <span className="inline-flex items-center gap-1.5">
              {isToday ? formatDateLong(today) : `第 ${dayNumber(room, date)} 天・${future ? "預覽" : "補做"}`}
              <PrototypeBadge />
            </span>
          }
          actions={barActions}
        />

        <DayStrip room={room} today={today} value={date} onChange={pick} />
        <DayHeading room={room} today={today} value={date} onJump={pick} />

        {future && !readOnly && (
          <p className="mb-3 flex items-center gap-2 rounded-2xl bg-sand-100 px-3.5 py-3 text-[14px] text-ink-700">
            <Eye size={18} aria-hidden className="shrink-0 text-ink-500" />
            還沒到這天，可以先看看、排好這天要做的事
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
          /* 摘要卡：今日整體完成 */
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

        {/* 只有這天（課表） */}
        {(dayOnly.length > 0 || (!readOnly && !isToday)) && (
          <GroupTitle icon={CalendarClock} count={dayOnly.length}>
            {isToday ? "只有今天" : `只有 ${shortDate(date)}`}
          </GroupTitle>
        )}
        {dayOnly.length > 0 && (
          <div className="space-y-3">
            {dayOnly.map((task) => (
              <TaskItem key={`${task.id}-${date}`} room={room} task={task} readOnly={readOnly} date={date} future={future} />
            ))}
          </div>
        )}
        {!readOnly && !isToday && (
          <div className={cn("flex gap-2", dayOnly.length > 0 && "mt-3")}>
            <button
              type="button"
              onClick={() => setAdding({ personal: true, date })}
              className="flex h-16 min-w-0 flex-1 items-center gap-3 rounded-3xl border-2 border-dashed border-sea-200 bg-white/70 px-4 text-left transition-transform active:scale-[0.98]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sea-500 text-white" aria-hidden>
                <Plus size={20} strokeWidth={2.6} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold text-ink-900">新增這天的任務</span>
                <span className="block truncate text-[12px] text-ink-500">只排在 {shortDate(date)}，像課表一樣先排好</span>
              </span>
            </button>
            {admin && (
              <button
                type="button"
                onClick={() => setAdding({ personal: false, date })}
                aria-label={`新增 ${shortDate(date)} 這天的共同任務`}
                className="flex h-16 shrink-0 flex-col items-center justify-center rounded-3xl bg-sea-50 px-3.5 text-sea-700 transition-transform active:scale-95"
              >
                <Users size={18} aria-hidden />
                <span className="text-[12px] font-semibold">共同</span>
              </button>
            )}
          </div>
        )}

        {/* 共同任務 */}
        <GroupTitle icon={Users} count={shared.length}>
          共同任務
        </GroupTitle>
        {shared.length === 0 && sharedCount > 0 ? (
          <p className="px-1 text-[13px] text-ink-500">{offWord}沒有排共同任務，可以休息一下</p>
        ) : shared.length === 0 ? (
          <Card className="flex flex-col items-center py-8 text-center">
            <IconTile icon={ListChecks} tone="sand" size="xl" />
            <p className="mt-3 text-[15px] font-semibold text-ink-900">還沒有共同任務</p>
            {admin && !readOnly ? (
              <button
                type="button"
                onClick={() => setAdding({ personal: false })}
                className="mt-3 inline-flex h-12 items-center gap-1.5 rounded-full bg-sea-50 px-5 text-[15px] font-semibold text-sea-600 transition-transform active:scale-95"
              >
                <Plus size={18} aria-hidden />
                新增共同任務
              </button>
            ) : (
              <p className="mt-0.5 text-[13px] text-ink-500">等房主設定</p>
            )}
          </Card>
        ) : (
          <div className="space-y-3">
            {shared.map((task) => (
              <TaskItem key={`${task.id}-${date}`} room={room} task={task} readOnly={readOnly} date={date} future={future} />
            ))}
          </div>
        )}

        {/* 我的小任務 */}
        {(mine.length > 0 || (!readOnly && isToday)) && (
          <GroupTitle icon={UserRound} count={mine.length}>
            我的小任務
          </GroupTitle>
        )}
        {mine.length > 0 && (
          <div className="space-y-3">
            {mine.map((task) => (
              <TaskItem key={`${task.id}-${date}`} room={room} task={task} readOnly={readOnly} date={date} future={future} />
            ))}
          </div>
        )}
        {!readOnly && isToday && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setAdding({ personal: true })}
              className="flex h-16 min-w-0 flex-1 items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-sand-300 bg-white/60 text-[16px] font-semibold text-ink-700 transition-transform active:scale-[0.98]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-coral-100 text-coral-700" aria-hidden>
                <Plus size={20} strokeWidth={2.6} />
              </span>
              加我的小任務
            </button>
            <button
              type="button"
              onClick={() => setAdding({ personal: true, date })}
              aria-label="新增只有今天的任務"
              className="flex h-16 shrink-0 flex-col items-center justify-center rounded-3xl bg-sea-50 px-3.5 text-sea-700 transition-transform active:scale-95"
            >
              <CalendarPlus size={18} aria-hidden />
              <span className="text-[12px] font-semibold">只有今天</span>
            </button>
          </div>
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
              <div id="off-tasks" className="mt-3 space-y-3 opacity-90">
                {off.map((task) => (
                  <TaskItem key={`${task.id}-${date}`} room={room} task={task} readOnly={readOnly} date={date} future={future} />
                ))}
              </div>
            )}
          </div>
        )}

        {!readOnly && (
          <TaskFormSheet
            open={addOpen}
            onClose={() => setAddOpen(false)}
            room={room}
            personal={adding.personal}
            presetDate={adding.date}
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
