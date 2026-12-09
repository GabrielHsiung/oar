"use client";

import { CalendarCheck, CalendarDays, CalendarRange, Check, Lock, MoreHorizontal, PartyPopper, Pencil, Plus, Repeat, Trash2, UserRound, Users } from "lucide-react";
import { useRef, useState } from "react";
import { Pill } from "@/components/ui/App";
import { Input } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDateShort, todayKey } from "@/lib/dates";
import { checklistFor, isAdmin, isDailyChecklist, isPlanTask, itemDoneOn, taskDayProgress } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ChecklistItem, DateKey, Room, Task } from "@/lib/types";
import { useCelebrateArm } from "./celebration";
import { ConfirmSheet } from "./ConfirmSheet";
import { PlanImportSheet } from "./PlanImportSheet";
import { RoundButton, TaskCard } from "./TaskCard";
import { haptics } from "@/lib/haptics";

/** 長按 0.5 秒開項目選單；長按後的那次點擊不算打勾 */
function useLongPress(onLong: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(false);
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return {
    fired,
    handlers: {
      onPointerDown: () => {
        fired.current = false;
        clear();
        timer.current = setTimeout(() => {
          fired.current = true;
          onLong();
        }, 500);
      },
      onPointerUp: clear,
      onPointerLeave: clear,
      onPointerCancel: clear,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    },
  };
}

/**
 * D-4 Checklist：勾選、新增、改名、改日期、刪除。
 * - 一般清單（里程碑）：不分天；計入共同船的是共同項目。
 * - 每日清單／每日計畫：跟著日期列，那天看得到的項目＝每天都有的＋排在那天的；勾完＝那天完成。
 *   未來的日子只能預覽（還可以先加項目），不能打勾。
 */
export function ChecklistTask({
  room,
  task,
  readOnly,
  date = todayKey(),
  future = false,
}: {
  room: Room;
  task: Task;
  readOnly: boolean;
  date?: DateKey;
  /** 選到未來的日子：只能看、不能勾 */
  future?: boolean;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const arm = useCelebrateArm();
  const me = state.currentUserId;
  const daily = isDailyChecklist(state, task);
  const plan = isPlanTask(state, task);
  const p = taskDayProgress(state, task, me, daily ? date : todayKey());
  const items = p.checklist?.items ?? [];
  const allItems = checklistFor(state, task, me);
  const personal = task.ownerId !== null;
  const admin = isAdmin(state, room.id, me);
  /** 能排計畫／加共同項目：共同任務＝房主；個人任務＝本人 */
  const canManage = !readOnly && (personal ? task.ownerId === me : admin);
  const canEditItem = (item: ChecklistItem) => !readOnly && (item.userId === null ? admin : item.userId === me);
  const isDone = (item: ChecklistItem) => (daily ? itemDoneOn(state, item, me, date) : item.isCompleted);
  const isToday = date === todayKey();
  const dayWord = isToday ? "今天" : formatDateShort(date);
  const completed = p.checklist?.completed ?? 0;
  const checkLocked = readOnly || (daily && future);

  /** 新增項目的對象：房主在共同任務可以選給大家或只有我 */
  const [audience, setAudience] = useState<"all" | "me">("all");
  const canShare = !personal && admin;
  const shared = daily ? canShare && audience === "all" : task.countsTowardRoom;
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState<ChecklistItem | null>(null);
  const [deleting, setDeleting] = useState<ChecklistItem | null>(null);
  const [planOpen, setPlanOpen] = useState(false);

  const toggle = (item: ChecklistItem) => {
    if (checkLocked) return;
    const wasDone = isDone(item);
    if (!wasDone) arm();
    const r = daily ? actions.toggleDailyCheck(item.id, date) : actions.toggleChecklistItem(item.id);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    haptics.light();
    if (wasDone) {
      toast(`「${item.title}」改回未完成`, "info");
      return;
    }
    const allDone = p.checklist && p.checklist.completed + 1 === p.checklist.total;
    toast(allDone ? (daily ? `${dayWord}的清單全部勾完了！` : `完成「${item.title}」，全部完成了！`) : `完成「${item.title}」`, "success");
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const r = daily ? actions.addChecklistItem(task.id, draft, shared, true, date) : actions.addChecklistItem(task.id, draft, shared);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(daily ? `已加到 ${dayWord}${shared ? "（給大家）" : ""}` : shared ? "已新增共同項目" : "已新增項目", "success");
    setDraft("");
  };

  const addLabel = daily ? `${isToday ? "今天" : "這天"}多加一項` : shared ? "新增共同項目" : "新增項目";

  return (
    <TaskCard
      room={room}
      task={task}
      value={p.value}
      target={p.target}
      ratio={p.ratio}
      done={p.done}
      readOnly={readOnly}
      subtitle={
        daily ? (
          <span className={cn("font-semibold", p.done ? "text-leaf-600" : "text-ink-500")}>
            <span className="tabular">
              {completed}/{items.length}
            </span>{" "}
            {dayWord}
            {future ? "・預覽" : p.done ? "・完成了" : items.length ? "・勾完＝完成" : "・沒有排內容"}
          </span>
        ) : undefined
      }
    >
      {daily && p.done && (
        <div className="mb-2 flex items-center gap-2.5 rounded-2xl bg-leaf-50 px-3.5 py-2.5 text-leaf-600 motion-safe:animate-[oar-check-pop_420ms_ease-out]">
          <PartyPopper size={20} aria-hidden className="shrink-0" />
          <p className="text-[14px] font-semibold">{dayWord}的清單都勾完了，{isToday ? "今天" : "這天"}完成！</p>
        </div>
      )}
      <div className="-mt-1 mb-1 flex min-h-12 flex-wrap items-center justify-between gap-2">
        {plan ? (
          <Pill icon={CalendarRange} tone="leaf">
            每日計畫・每天內容不同
          </Pill>
        ) : daily ? (
          <Pill icon={CalendarCheck} tone="leaf">
            每日清單・每天重新打勾
          </Pill>
        ) : personal ? (
          <span />
        ) : shared ? (
          <Pill icon={Users} tone="sea">
            共同
          </Pill>
        ) : (
          <Pill icon={Lock} tone="sand">
            私人
          </Pill>
        )}
        {canManage && (daily || allItems.length === 0) && (
          <button
            type="button"
            onClick={() => setPlanOpen(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-sea-50 px-3.5 text-[14px] font-semibold text-sea-600 transition-transform active:scale-95"
          >
            <CalendarRange size={18} aria-hidden />
            排每日計畫
          </button>
        )}
      </div>

      {items.length > 0 && (
        <ul className="divide-y divide-line">
          {items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              done={isDone(item)}
              locked={checkLocked}
              showTag={daily}
              plan={plan}
              personalTask={personal}
              editable={canEditItem(item)}
              onToggle={() => toggle(item)}
              onMenu={() => setMenu(item)}
            />
          ))}
        </ul>
      )}
      {items.length === 0 && (readOnly || daily) && (
        <p className="py-2 text-[13px] text-ink-500">{daily ? `${isToday ? "今天" : "這天"}沒有排內容` : "沒有項目"}</p>
      )}

      {!readOnly && (
        <form onSubmit={add} className={cn(items.length > 0 && "border-t border-line")}>
          <div className="flex min-h-14 items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sea-50 text-sea-600" aria-hidden>
              <Plus size={18} strokeWidth={2.4} />
            </span>
            <input
              aria-label={addLabel}
              placeholder={addLabel}
              maxLength={100}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-ink-900 placeholder:text-ink-300 focus:outline-none"
            />
            {draft.trim() && <RoundButton icon={Check} type="submit" label="新增" variant="sea" />}
          </div>
          {daily && canShare && draft.trim() !== "" && (
            <div role="radiogroup" aria-label="給誰" className="mb-1 ml-11 flex gap-2">
              {(
                [
                  { v: "all", label: "給大家", icon: Users },
                  { v: "me", label: "只有我", icon: UserRound },
                ] as const
              ).map((o) => (
                <button
                  key={o.v}
                  type="button"
                  role="radio"
                  aria-checked={audience === o.v}
                  onClick={() => setAudience(o.v)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1 rounded-full px-3 text-[13px] font-semibold transition-transform active:scale-95",
                    audience === o.v ? "bg-sea-500 text-white" : "bg-sand-100 text-ink-700",
                  )}
                >
                  <o.icon size={14} aria-hidden />
                  {o.label}
                </button>
              ))}
            </div>
          )}
        </form>
      )}

      <ItemSheet
        item={menu}
        daily={daily}
        date={date}
        onClose={() => setMenu(null)}
        onDelete={(it) => {
          setMenu(null);
          setDeleting(it);
        }}
      />

      <ConfirmSheet
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="刪除這個項目？"
        body={deleting ? `「${deleting.title}」會被移除${deleting.userId === null ? "，其他成員也看不到了" : ""}。` : undefined}
        confirmLabel="刪除"
        onConfirm={() => {
          if (!deleting) return;
          const r = actions.deleteChecklistItem(deleting.id);
          toast(r.ok ? "已刪除項目" : r.error, r.ok ? "info" : "error");
        }}
      />

      {canManage && <PlanImportSheet open={planOpen} onClose={() => setPlanOpen(false)} room={room} task={task} />}
    </TaskCard>
  );
}

function ItemRow({
  item,
  done,
  locked,
  showTag,
  plan,
  personalTask,
  editable,
  onToggle,
  onMenu,
}: {
  item: ChecklistItem;
  done: boolean;
  locked: boolean;
  showTag: boolean;
  plan: boolean;
  personalTask: boolean;
  editable: boolean;
  onToggle: () => void;
  onMenu: () => void;
}) {
  const lp = useLongPress(onMenu);
  /** 小字：每日計畫裡每天都有的項目標「每天」；共同任務裡自己加的標「只有我」 */
  const tags = [
    showTag && plan && item.planDate === null ? "每天" : null,
    showTag && !personalTask && item.userId !== null ? "只有我" : null,
  ].filter(Boolean);
  return (
    <li className="flex min-h-14 items-center gap-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-disabled={locked}
        {...(editable ? lp.handlers : {})}
        onClick={() => {
          if (lp.fired.current) {
            lp.fired.current = false;
            return;
          }
          onToggle();
        }}
        className={cn(
          "flex min-h-14 min-w-0 flex-1 touch-manipulation items-center gap-3 py-2 text-left select-none [-webkit-touch-callout:none]",
          locked ? "cursor-default" : "transition-transform active:scale-[0.98]",
        )}
      >
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
            done ? "bg-leaf-500 text-white" : locked ? "bg-sand-100 ring-2 ring-sand-300 ring-inset" : "bg-white ring-2 ring-ink-300 ring-inset",
          )}
          aria-hidden
        >
          {done && <Check size={18} strokeWidth={3} className="motion-safe:animate-[oar-check-pop_320ms_ease-out]" />}
        </span>
        <span className="min-w-0">
          <span className={cn("block text-[15px] break-words", done ? "text-ink-500 line-through" : "text-ink-900")}>{item.title}</span>
          {tags.length > 0 && <span className="block text-[12px] text-ink-500">{tags.join("・")}</span>}
        </span>
      </button>
      {editable && <RoundButton icon={MoreHorizontal} label={`「${item.title}」的選項`} variant="ghost" iconSize={18} onClick={onMenu} />}
    </li>
  );
}

/** 項目選單：改名、改日期（每日清單）、刪除 */
function ItemSheet({
  item,
  daily,
  date,
  onClose,
  onDelete,
}: {
  item: ChecklistItem | null;
  daily: boolean;
  date: DateKey;
  onClose: () => void;
  onDelete: (it: ChecklistItem) => void;
}) {
  return (
    <Sheet open={item !== null} onClose={onClose} title="項目選項">
      {item && <ItemSheetBody key={item.id} item={item} daily={daily} date={date} onClose={onClose} onDelete={onDelete} />}
    </Sheet>
  );
}

function ItemSheetBody({
  item,
  daily,
  date,
  onClose,
  onDelete,
}: {
  item: ChecklistItem;
  daily: boolean;
  date: DateKey;
  onClose: () => void;
  onDelete: (it: ChecklistItem) => void;
}) {
  const { actions } = usePrototype();
  const toast = useToast();
  const [title, setTitle] = useState(item.title);
  const [day, setDay] = useState<DateKey>(item.planDate ?? date);

  const run = (r: { ok: true } | { ok: false; error: string }, msg: string) => {
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(msg, "success");
    onClose();
  };

  const rowBtn =
    "flex h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 text-left text-[15px] font-semibold text-ink-900 shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] disabled:opacity-40";

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim() === item.title) return onClose();
          run(actions.renameChecklistItem(item.id, title), "已改名");
        }}
        className="space-y-1.5"
      >
        <label htmlFor="item-title" className="block text-sm font-medium text-ink-900">
          名稱
        </label>
        <div className="flex items-center gap-2">
          <Input id="item-title" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} className="h-12 min-w-0 flex-1" />
          <RoundButton icon={Pencil} type="submit" label="儲存名稱" variant="sea" disabled={!title.trim()} />
        </div>
      </form>

      {daily && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-ink-900">
            日期
            <span className="ml-2 text-[13px] font-normal text-ink-500">
              現在：{item.planDate ? `排在 ${formatDateShort(item.planDate)}` : "每天都有"}
            </span>
          </p>
          <div className="flex items-center gap-2">
            <Input
              aria-label="改到哪一天"
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="h-12 min-w-0 flex-1"
            />
            <button
              type="button"
              disabled={!day || day === item.planDate}
              onClick={() => run(actions.setChecklistItemDate(item.id, day), `移到 ${formatDateShort(day)}`)}
              className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-sea-500 px-4 text-[14px] font-semibold text-white transition-transform active:scale-95 disabled:opacity-40"
            >
              <CalendarDays size={18} aria-hidden />
              {item.planDate ? "改到這天" : "只放這天"}
            </button>
          </div>
          {item.planDate && (
            <button type="button" className={rowBtn} onClick={() => run(actions.setChecklistItemDate(item.id, null), "改成每天都有")}>
              <Repeat size={20} className="text-leaf-600" aria-hidden />
              改成每天都有
            </button>
          )}
        </div>
      )}

      <button type="button" className={cn(rowBtn, "text-coral-700")} onClick={() => onDelete(item)}>
        <Trash2 size={20} aria-hidden />
        刪除這個項目
      </button>
    </div>
  );
}
