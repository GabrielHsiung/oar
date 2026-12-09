"use client";

import { BookmarkCheck, CalendarCheck, CalendarRange, Check, ChevronDown, Eye, ListChecks, CircleCheck, Lock, Plus, PlusCircle, Sailboat, Target, Users, X, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatAmount, formatMinutes } from "@/lib/format";
import { todayKey } from "@/lib/dates";
import { checklistFor, isAdmin, isDailyChecklist, isPlanTask } from "@/lib/selectors";
import { usePrototype, type NewTaskInput } from "@/lib/store/prototype-store";
import type { DateKey, InputMode, Room, Task, TrackingType } from "@/lib/types";
import { TYPE_ICON } from "./meta";
import {
  DEFAULT_SCHEDULE,
  SchedulePicker,
  ScheduleSummaryLine,
  scheduleFromTask,
  scheduleSummary,
  scheduleToInput,
  scheduleValid,
  shortDate,
  type ScheduleValue,
} from "./SchedulePicker";

/** 表單上的類型：check＝打勾型（數量型、目標 1 次） */
type FormKind = TrackingType | "check";
const KINDS: FormKind[] = ["check", "time", "quantity", "checklist", "free"];
const KIND_META: Record<FormKind, { icon: LucideIcon; label: string; hint: string }> = {
  time: { icon: TYPE_ICON.time.icon, label: "時間", hint: "計時或補登分鐘數，例如讀書、練琴" },
  quantity: { icon: TYPE_ICON.quantity.icon, label: "數量", hint: "記下做了多少，例如頁數、題數、公里" },
  check: { icon: CircleCheck, label: "打勾", hint: "做了就打勾，不用算數量，例如運動、早睡" },
  checklist: { icon: TYPE_ICON.checklist.icon, label: "清單", hint: "幾個小項目，可以每天重新打勾，或每天內容不同" },
  free: { icon: TYPE_ICON.free.icon, label: "自由", hint: "不算量，寫下今天做了什麼" },
};

/** 清單的三種模式：一般（里程碑）、每日清單（每天同樣的項目）、每日計畫（每天內容不同） */
type ListMode = "list" | "daily" | "plan";
const LIST_MODES: { value: ListMode; icon: LucideIcon; label: string; hint: string }[] = [
  { value: "list", icon: ListChecks, label: "一般清單", hint: "一項一項完成，不分天" },
  { value: "daily", icon: CalendarCheck, label: "每日清單", hint: "每天同樣幾項，重新打勾" },
  { value: "plan", icon: CalendarRange, label: "每日計畫", hint: "每天內容不同，像讀經計畫" },
];

/** 這個類型能不能推動房間的船（單位要跟房間一致） */
function canCount(room: Room, kind: FormKind, daily: boolean): boolean {
  if (room.goalMode === "none") return false;
  if (room.goalType === "checklist") return kind === "checklist" && !daily;
  if (room.goalType === "time") return kind === "time";
  if (kind === "check") return room.goalUnit === "次";
  return kind === "quantity";
}

/** 誰的任務、誰看得到：公開＝我的（房間看得到）、私人＝只有我、room＝共同任務（房主） */
type Audience = "public" | "private" | "room";
const AUDIENCE: Record<Audience, { icon: LucideIcon; label: string; line: string }> = {
  public: { icon: Eye, label: "公開", line: "房間的夥伴看得到你在做這件事，完成會出現在動態" },
  private: { icon: Lock, label: "私人", line: "只有你看得到，不會出現在動態，也不會通知別人" },
  room: { icon: Users, label: "給大家", line: "共同任務：房間每個人的清單都會出現" },
};

/**
 * 新增／編輯任務（v10.1：一個入口「＋ 加任務」）。
 * - 新增：預設打勾型、公開、「這天就好」（排在 presetDate）；房主多一個「給大家（共同任務）」。
 * - 編輯：類型不能改；個人任務可以切公開／私人。
 * - 目標、說明、記錄方式、清單模式、推動船都收在「更多設定」。
 */
export function TaskFormSheet({
  open,
  onClose,
  room,
  task,
  personal,
  presetDate,
  onPlanCreated,
}: {
  open: boolean;
  onClose: () => void;
  room: Room;
  task?: Task;
  /** 新增時一開始選「我的」（true）或「給大家」（false，房主） */
  personal: boolean;
  /** 新增時「這天就好」的日期（目前看的那天） */
  presetDate?: DateKey;
  /** 新建了「每日計畫」清單（給任務名稱），讓外面接著打開排計畫 */
  onPlanCreated?: (title: string) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={task ? "編輯任務" : "加任務"}>
      {open && <TaskForm room={room} task={task} personal={personal} presetDate={presetDate} onDone={onClose} onPlanCreated={onPlanCreated} />}
    </Sheet>
  );
}

function TaskForm({
  room,
  task,
  personal: startPersonal,
  presetDate,
  onDone,
  onPlanCreated,
}: {
  room: Room;
  task?: Task;
  personal: boolean;
  presetDate?: DateKey;
  onDone: () => void;
  onPlanCreated?: (title: string) => void;
}) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const editing = Boolean(task);
  const admin = isAdmin(state, room.id, state.currentUserId);
  const [audience, setAudienceRaw] = useState<Audience>(
    task ? (task.ownerId === null ? "room" : task.isPrivate ? "private" : "public") : startPersonal || !admin ? "public" : "room",
  );
  const personal = audience !== "room";
  const isPrivate = audience === "private";
  const [more, setMore] = useState(false);
  const [kind, setKind] = useState<FormKind>(task ? (task.simpleCheck && task.trackingType === "quantity" ? "check" : task.trackingType) : "check");
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [target, setTarget] = useState(task && task.targetValue > 0 ? String(task.targetValue) : "");
  const [unit, setUnit] = useState(task?.trackingType === "quantity" && !task.simpleCheck ? task.unit : "");
  const [counts, setCounts] = useState(task?.countsTowardRoom ?? false);
  const [inputMode, setInputMode] = useState<InputMode>(task?.inputMode ?? "amount");
  const onceAt = (d?: DateKey): ScheduleValue => ({ ...DEFAULT_SCHEDULE, kind: "once", date: d ?? todayKey() });
  const [schedule, setScheduleRaw] = useState<ScheduleValue>(() =>
    task ? scheduleFromTask(task) : startPersonal || !admin ? onceAt(presetDate) : { ...DEFAULT_SCHEDULE },
  );
  /** 使用者自己動過「什麼時候」：切換給大家／我的時就不再自動換預設 */
  const [touched, setTouched] = useState(false);
  const setSchedule = (v: ScheduleValue) => {
    setTouched(true);
    setScheduleRaw(v);
  };
  const setAudience = (a: Audience) => {
    setAudienceRaw(a);
    // 小任務預設「這天就好」，共同任務預設「每天」
    if (!editing && !touched) setScheduleRaw(a === "room" ? { ...DEFAULT_SCHEDULE } : onceAt(presetDate));
  };
  const wasDaily = task ? isDailyChecklist(state, task) : false;
  const wasPlan = task ? isPlanTask(state, task) : false;
  const [listMode, setListMode] = useState<ListMode>(wasPlan ? "plan" : (task ? wasDaily : personal) ? "daily" : "list");
  const daily = listMode !== "list";
  const isPlan = listMode === "plan";
  const [items, setItems] = useState<string[]>([]);
  const [itemDraft, setItemDraft] = useState("");

  const type: TrackingType = kind === "check" ? "quantity" : kind;
  const simple = kind === "check";
  const hasTarget = (type === "time" || type === "quantity") && !simple;
  const isDaily = type === "checklist" && daily;
  const isPlanMode = type === "checklist" && isPlan;
  /** 一般清單（里程碑）不分天，不用排程（除非是「只有這天」）；每日計畫看排了哪幾天 */
  const once = schedule.kind === "once";
  const showSchedule = type !== "checklist" || (isDaily && !isPlan) || (once && !isPlanMode);
  const countable = !personal && canCount(room, kind, isDaily);
  const countsOn = countable && counts;
  /** 計入船的數量型：單位跟房間一樣 */
  const lockedUnit = countsOn && type === "quantity" && !simple ? room.goalUnit : null;
  const finalUnit = simple ? "次" : type === "time" ? "分鐘" : type === "checklist" ? "項" : type === "free" ? "" : (lockedUnit ?? unit.trim());
  const targetNum = simple ? 1 : target.trim() === "" ? 0 : Number(target);
  const targetOk = !hasTarget || (Number.isFinite(targetNum) && targetNum >= 0);
  const unitOk = type !== "quantity" || finalUnit !== "";
  /** 新的每日清單至少要一個小項目（每日的設定存在項目上） */
  const itemsOk = editing || !isDaily || isPlan || items.length > 0 || itemDraft.trim() !== "";
  const valid = title.trim() !== "" && targetOk && unitOk && itemsOk && (!showSchedule || scheduleValid(schedule));
  const sched = showSchedule ? scheduleToInput(schedule) : { scheduleDays: [], timesPerWeek: null, onlyDate: null };

  /** 一行人話摘要 */
  const how = simple
    ? "做了就打勾"
    : isPlanMode
      ? "每天內容不同，勾完那天的項目＝完成"
      : isDaily
      ? "勾完所有小項目＝完成"
      : type === "checklist"
        ? "一項一項完成，不分哪一天"
        : type === "free"
          ? "寫下做了什麼"
          : targetNum > 0
            ? `每次 ${type === "time" ? formatMinutes(targetNum) : formatAmount(targetNum, finalUnit || "")}`
            : "記下做了多少";
  const summary = showSchedule ? scheduleSummary(schedule, how) : how;

  const addItem = () => {
    const t = itemDraft.trim();
    if (!t) return;
    setItems((xs) => [...xs, t]);
    setItemDraft("");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    if (task) {
      const r = actions.updateTask(task.id, {
        title,
        description: description.trim(),
        ...(hasTarget || simple ? { targetValue: targetNum } : {}),
        ...(type === "quantity" ? { unit: finalUnit, inputMode: simple ? "amount" : inputMode, simpleCheck: simple } : {}),
        ...(countable || task.countsTowardRoom ? { countsTowardRoom: countsOn } : {}),
        ...(task.ownerId !== null ? { isPrivate } : {}),
        ...sched,
      });
      if (!r.ok) {
        toast(r.error, "error");
        return;
      }
      // 清單切換「每日清單」：TaskPatch 沒有這個欄位，把我看得到的項目重建成新的模式（每日計畫不切換）
      if (type === "checklist" && !wasPlan && isDaily !== wasDaily) {
        const mine = checklistFor(state, task, state.currentUserId);
        for (const it of mine) {
          actions.deleteChecklistItem(it.id);
          actions.addChecklistItem(task.id, it.title, it.userId === null, isDaily);
        }
      }
      toast("已更新任務", "success");
      onDone();
      return;
    }
    const pending = itemDraft.trim();
    const input: NewTaskInput = {
      title,
      description: description.trim(),
      trackingType: type,
      targetValue: hasTarget || simple ? targetNum : 0,
      targetPeriod: "daily",
      unit: finalUnit,
      countsTowardRoom: countsOn,
      inputMode: type === "quantity" && !simple ? inputMode : "amount",
      checklist: type === "checklist" ? (pending ? [...items, pending] : items) : undefined,
      simpleCheck: simple,
      checklistDaily: isDaily,
      isPrivate: personal && isPrivate,
      ...sched,
    };
    const r = actions.addTask(room.id, input, personal);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    const where = sched.onlyDate ? (sched.onlyDate === todayKey() ? "今天" : shortDate(sched.onlyDate)) : null;
    toast(
      !personal
        ? `已新增共同任務「${title.trim()}」`
        : `${where ? `${where}多了` : "已加入"}「${title.trim()}」${isPrivate ? "（只有你看得到）" : ""}`,
      "success",
    );
    onDone();
    if (isPlanMode) {
      if (onPlanCreated) onPlanCreated(title.trim());
      else toast("在任務卡上按「排每日計畫」貼上每天的內容", "info");
    }
  };

  /** 「更多設定」裡有哪些東西（收起來時顯示在按鈕上） */
  const moreParts = [
    "說明",
    type === "time" ? "目標" : null,
    type === "quantity" && !simple ? "記錄方式" : null,
    type === "checklist" && !wasPlan ? "清單模式" : null,
    countable ? "推動船" : null,
  ].filter(Boolean);
  const audiences: Audience[] = editing ? (task?.ownerId === null ? [] : ["public", "private"]) : admin ? ["public", "private", "room"] : ["public", "private"];

  const segBtn = (active: boolean) =>
    cn(
      "flex items-center justify-center gap-1.5 rounded-xl text-[14px] font-semibold transition-[transform,background-color] active:scale-95",
      active ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-500",
    );

  const targetRow = (
    <div className="flex items-center gap-2">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sun-100 text-sun-700" aria-hidden>
        <Target size={20} />
      </span>
      <Input
        id="task-target"
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        placeholder="0"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        className="tabular h-12 w-24 text-center text-[17px] font-semibold"
      />
      {type === "time" ? (
        <span className="text-[15px] text-ink-700">分鐘</span>
      ) : lockedUnit ? (
        <span className="text-[15px] text-ink-700">{lockedUnit}</span>
      ) : (
        <Input
          aria-label="單位"
          maxLength={8}
          placeholder="單位：頁、題、公里"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="h-12 min-w-0 flex-1"
        />
      )}
    </div>
  );
  const targetLabel = `${personal ? "目標" : "房間預設目標"}（${schedule.kind === "daily" ? "每天" : once ? "那天" : "做的那天"}）`;

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="要做什麼" htmlFor="task-title">
        <Input
          id="task-title"
          autoFocus={!editing}
          maxLength={40}
          placeholder={personal ? "例：背 20 個單字、喝 8 杯水" : "例：每日閱讀"}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="h-12 text-[16px]"
        />
      </Field>

      {!editing && (
        <Field label="怎麼算完成">
          <div role="radiogroup" aria-label="任務類型" className="grid grid-cols-5 gap-1.5">
            {KINDS.map((t) => {
              const meta = KIND_META[t];
              const Icon = meta.icon;
              const active = kind === t;
              return (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setKind(t)}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 rounded-2xl text-[13px] font-semibold transition-transform active:scale-95",
                    active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-white text-ink-700 shadow-[var(--shadow-card)]",
                  )}
                >
                  <Icon size={22} aria-hidden />
                  {meta.label}
                </button>
              );
            })}
          </div>
          <p className="px-1 text-[12px] text-ink-500">{KIND_META[kind].hint}</p>
        </Field>
      )}

      {type === "quantity" && !simple && (
        <Field label={targetLabel} htmlFor="task-target">
          {targetRow}
        </Field>
      )}

      {type === "checklist" && wasPlan && (
        <p className="flex items-center gap-2 rounded-2xl bg-leaf-50 px-3.5 py-3 text-[13px] text-leaf-600">
          <CalendarRange size={18} aria-hidden className="shrink-0" />
          每日計畫：要改每天的內容，在任務卡上按「排每日計畫」或項目旁的「⋯」。
        </p>
      )}

      {!editing && isPlanMode && (
        <p className="flex items-start gap-2 rounded-2xl bg-sea-50 px-3.5 py-3 text-[13px] leading-relaxed text-sea-600">
          <CalendarRange size={18} aria-hidden className="mt-0.5 shrink-0" />
          建好後會打開「排每日計畫」，貼上每天的內容（例：一行一天「太 1」「太 2」…）。
        </p>
      )}

      {!editing && type === "checklist" && (
        <Field
          label={isPlanMode ? "每天都有的項目（選填）" : isDaily ? "每天要做的小項目" : "項目"}
          hint={isPlanMode ? "例：靈修禱告。每天不同的內容等一下再排" : undefined}
          htmlFor="task-item"
        >
          {items.length > 0 && (
            <ul className="space-y-1.5">
              {items.map((it, i) => (
                <li key={`${i}-${it}`} className="flex h-12 items-center gap-2 rounded-xl bg-white pr-1 pl-3.5 ring-1 ring-line">
                  <span className="h-5 w-5 shrink-0 rounded-full ring-2 ring-ink-300 ring-inset" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[15px]">{it}</span>
                  <button
                    type="button"
                    aria-label={`移除 ${it}`}
                    onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-500 active:scale-95"
                  >
                    <X size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center gap-2">
            <Input
              id="task-item"
              placeholder="新增項目"
              maxLength={60}
              value={itemDraft}
              onChange={(e) => setItemDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addItem();
                }
              }}
              className="h-12 min-w-0 flex-1"
            />
            <button
              type="button"
              aria-label="加入項目"
              onClick={addItem}
              disabled={!itemDraft.trim()}
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sea-50 text-sea-600 transition-transform active:scale-95 disabled:opacity-40"
            >
              <Plus size={20} />
            </button>
          </div>
        </Field>
      )}

      {audiences.length > 0 && (
        <Field label="誰看得到">
          <div role="radiogroup" aria-label="誰看得到" className={cn("grid h-12 gap-1 rounded-2xl bg-sand-100 p-1", audiences.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
            {audiences.map((a) => {
              const m = AUDIENCE[a];
              const Icon = m.icon;
              return (
                <button key={a} type="button" role="radio" aria-checked={audience === a} onClick={() => setAudience(a)} className={segBtn(audience === a)}>
                  <Icon size={16} aria-hidden className={audience === a ? (a === "private" ? "text-ink-700" : "text-sea-600") : undefined} />
                  {m.label}
                </button>
              );
            })}
          </div>
          <p className="px-1 text-[12px] leading-relaxed text-ink-500">{AUDIENCE[audience].line}</p>
        </Field>
      )}

      {showSchedule && (
        <Field label="什麼時候">
          <SchedulePicker value={schedule} onChange={setSchedule} allowOnce />
          {schedule.kind === "days" && !schedule.days.length && <p className="mt-2 text-[13px] text-coral-700">至少選一天</p>}
        </Field>
      )}

      <div>
        <button
          type="button"
          aria-expanded={more}
          aria-controls="task-more"
          onClick={() => setMore((v) => !v)}
          className="flex h-12 w-full items-center gap-2 rounded-2xl px-1 text-left text-[15px] font-semibold text-ink-700 active:opacity-70"
        >
          <span className="flex-1">更多設定</span>
          {!more && <span className="truncate text-[12px] font-normal text-ink-500">{moreParts.join("、")}</span>}
          <ChevronDown size={18} aria-hidden className={cn("shrink-0 text-ink-500 transition-transform", more && "rotate-180")} />
        </button>
        {more && (
          <div id="task-more" className="mt-2 space-y-5">
            <Field label="說明" htmlFor="task-desc">
              <Input
                id="task-desc"
                maxLength={120}
                placeholder="選填"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-12"
              />
            </Field>

            {type === "time" && (
              <Field label={targetLabel} htmlFor="task-target">
                {targetRow}
              </Field>
            )}

            {type === "quantity" && !simple && (
              <Field label="記錄方式">
                <div role="radiogroup" aria-label="記錄方式" className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: "amount", icon: PlusCircle, label: "這次做了多少", example: "例：+14 頁" },
                      { value: "cumulative", icon: BookmarkCheck, label: "做到第幾", example: "例：讀到第 56 頁" },
                    ] as const
                  ).map((o) => {
                    const active = inputMode === o.value;
                    const Icon = o.icon;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setInputMode(o.value)}
                        className={cn(
                          "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-2 text-center transition-transform active:scale-95",
                          active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-white text-ink-700 shadow-[var(--shadow-card)]",
                        )}
                      >
                        <Icon size={20} aria-hidden />
                        <span className="text-[14px] font-semibold">{o.label}</span>
                        <span className={cn("text-[11px]", active ? "text-sea-100" : "text-ink-500")}>{o.example}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>
            )}

            {type === "checklist" && !wasPlan && (
              <Field label="清單怎麼用">
                <div role="radiogroup" aria-label="清單怎麼用" className={cn("grid gap-1.5", editing ? "grid-cols-2" : "grid-cols-3")}>
                  {LIST_MODES.filter((m) => !editing || m.value !== "plan").map((m) => {
                    const active = listMode === m.value;
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setListMode(m.value)}
                        className={cn(
                          "flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2 text-center transition-transform active:scale-95",
                          active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-white text-ink-700 shadow-[var(--shadow-card)]",
                        )}
                      >
                        <Icon size={20} aria-hidden />
                        <span className="text-[14px] font-semibold">{m.label}</span>
                        <span className={cn("text-[11px] leading-tight", active ? "text-sea-100" : "text-ink-500")}>{m.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>
            )}

            {countable && (
              <button
                type="button"
                role="switch"
                aria-checked={counts}
                onClick={() => setCounts((v) => !v)}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-left shadow-[var(--shadow-card)] transition-transform active:scale-[0.98]"
              >
                <span
                  className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", counts ? "bg-sea-500 text-white" : "bg-sand-200 text-ink-500")}
                  aria-hidden
                >
                  <Sailboat size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-ink-900">推動共同的船</span>
                  {room.goalUnit && type !== "checklist" && <span className="block text-[12px] text-ink-500">單位：{room.goalUnit}</span>}
                </span>
                <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", counts ? "bg-sea-500" : "bg-sand-300")} aria-hidden>
                  <span className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left]", counts ? "left-[22px]" : "left-0.5")} />
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      <ScheduleSummaryLine text={summary} />

      <Button type="submit" block size="lg" disabled={!valid}>
        {editing ? <Check size={20} /> : <Plus size={20} />}
        {editing ? "儲存" : personal ? "加進我的任務" : "新增共同任務"}
      </Button>
    </form>
  );
}
