"use client";

import { BookmarkCheck, Check, Plus, PlusCircle, Sailboat, Target, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { usePrototype, type NewTaskInput } from "@/lib/store/prototype-store";
import type { InputMode, Room, Task, TrackingType } from "@/lib/types";
import { TYPE_ICON } from "./meta";

const TYPES: TrackingType[] = ["time", "quantity", "checklist", "free"];

/** 這個類型能不能推動房間的船（單位要跟房間一致） */
function canCount(room: Room, type: TrackingType): boolean {
  if (room.goalMode === "none") return false;
  if (room.goalType === "checklist") return type === "checklist";
  if (room.goalType === "time") return type === "time";
  return type === "quantity";
}

/**
 * 新增／編輯任務。
 * - task 沒給：新增；personal = true 加「我的小任務」，false 加共同任務（房主）
 * - task 有給：編輯名稱、說明、目標、單位、是否計入共同船（個人任務沒有這個選項）
 */
export function TaskFormSheet({
  open,
  onClose,
  room,
  task,
  personal,
}: {
  open: boolean;
  onClose: () => void;
  room: Room;
  task?: Task;
  personal: boolean;
}) {
  const title = task ? "編輯任務" : personal ? "加我的小任務" : "新增共同任務";
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open && <TaskForm room={room} task={task} personal={personal} onDone={onClose} />}
    </Sheet>
  );
}

function TaskForm({ room, task, personal, onDone }: { room: Room; task?: Task; personal: boolean; onDone: () => void }) {
  const { actions } = usePrototype();
  const toast = useToast();
  const editing = Boolean(task);
  const [type, setType] = useState<TrackingType>(task?.trackingType ?? "time");
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [target, setTarget] = useState(task && task.targetValue > 0 ? String(task.targetValue) : "");
  const [unit, setUnit] = useState(task?.trackingType === "quantity" ? task.unit : "");
  const [counts, setCounts] = useState(task?.countsTowardRoom ?? false);
  const [inputMode, setInputMode] = useState<InputMode>(task?.inputMode ?? "amount");
  const [items, setItems] = useState<string[]>([]);
  const [itemDraft, setItemDraft] = useState("");

  const hasTarget = type === "time" || type === "quantity";
  const countable = !personal && canCount(room, type);
  const countsOn = countable && counts;
  /** 計入船的數量型：單位跟房間一樣 */
  const lockedUnit = countsOn && type === "quantity" ? room.goalUnit : null;
  const finalUnit = type === "time" ? "分鐘" : type === "checklist" ? "項" : type === "free" ? "" : (lockedUnit ?? unit.trim());
  const targetNum = target.trim() === "" ? 0 : Number(target);
  const targetOk = !hasTarget || (Number.isFinite(targetNum) && targetNum >= 0);
  const unitOk = type !== "quantity" || finalUnit !== "";
  const valid = title.trim() !== "" && targetOk && unitOk;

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
        ...(hasTarget ? { targetValue: targetNum } : {}),
        ...(type === "quantity" ? { unit: finalUnit, inputMode } : {}),
        ...(countable ? { countsTowardRoom: countsOn } : {}),
      });
      if (!r.ok) {
        toast(r.error, "error");
        return;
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
      targetValue: hasTarget ? targetNum : 0,
      targetPeriod: "daily",
      unit: finalUnit,
      countsTowardRoom: countsOn,
      inputMode: type === "quantity" ? inputMode : "amount",
      checklist: type === "checklist" ? (pending ? [...items, pending] : items) : undefined,
    };
    const r = actions.addTask(room.id, input, personal);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(personal ? `已加入「${title.trim()}」` : `已新增共同任務「${title.trim()}」`, "success");
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {!editing && (
        <div role="radiogroup" aria-label="任務類型" className="grid grid-cols-4 gap-2">
          {TYPES.map((t) => {
            const meta = TYPE_ICON[t];
            const Icon = meta.icon;
            const active = type === t;
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setType(t)}
                className={cn(
                  "flex h-20 flex-col items-center justify-center gap-1.5 rounded-2xl text-[13px] font-semibold transition-transform active:scale-95",
                  active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-white text-ink-700 shadow-[var(--shadow-card)]",
                )}
              >
                <Icon size={24} aria-hidden />
                {meta.label}
              </button>
            );
          })}
        </div>
      )}

      <Field label="名稱" htmlFor="task-title">
        <Input
          id="task-title"
          autoFocus={!editing}
          maxLength={40}
          placeholder={personal ? "例：背 20 個單字" : "例：每日閱讀"}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="h-12"
        />
      </Field>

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

      {hasTarget && (
        <Field label="每日目標" htmlFor="task-target">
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
        </Field>
      )}

      {type === "quantity" && (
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

      {!editing && type === "checklist" && (
        <Field label="項目" htmlFor="task-item">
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
          <span
            className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", counts ? "bg-sea-500" : "bg-sand-300")}
            aria-hidden
          >
            <span className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left]", counts ? "left-[22px]" : "left-0.5")} />
          </span>
        </button>
      )}

      <Button type="submit" block size="lg" disabled={!valid}>
        {editing ? <Check size={20} /> : <Plus size={20} />}
        {editing ? "儲存" : personal ? "加入我的小任務" : "新增共同任務"}
      </Button>
    </form>
  );
}
