"use client";

import { CalendarClock, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { addDays, fromDateKey, todayKey } from "@/lib/dates";
import { checklistFor, isDailyChecklist } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room, Task } from "@/lib/types";
import { shortDate } from "./SchedulePicker";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

/**
 * 「複製到另一天」：用同樣的設定，在那天新增一個一樣的任務（排在那天，像課表排一週）。
 * from：目前看的那天（清單會帶那天看得到的項目）
 */
export function CopyToDaySheet({ open, onClose, room, task, from }: { open: boolean; onClose: () => void; room: Room; task: Task; from: DateKey }) {
  return (
    <Sheet open={open} onClose={onClose} title="複製到另一天">
      {open && <CopyForm room={room} task={task} from={from} onDone={onClose} />}
    </Sheet>
  );
}

function CopyForm({ room, task, from, onDone }: { room: Room; task: Task; from: DateKey; onDone: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const today = todayKey();
  const start = from >= today ? addDays(from, 1) : addDays(today, 1);
  const [date, setDate] = useState<DateKey>(start);
  const quick = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const inJourney = date >= room.startDate && (!room.endDate || date <= room.endDate);
  const same = task.onlyDate === date;

  const submit = () => {
    const personal = task.ownerId !== null;
    const items = task.trackingType === "checklist" ? checklistFor(state, task, state.currentUserId, from).map((c) => c.title) : undefined;
    const r = actions.addTask(
      room.id,
      {
        title: task.title,
        description: task.description,
        trackingType: task.trackingType,
        targetValue: task.targetValue,
        targetPeriod: task.targetPeriod,
        unit: task.unit,
        countsTowardRoom: task.countsTowardRoom,
        inputMode: task.inputMode,
        simpleCheck: task.simpleCheck,
        checklist: items,
        checklistDaily: task.trackingType === "checklist" ? isDailyChecklist(state, task) : undefined,
        onlyDate: date,
        isPrivate: personal ? task.isPrivate : undefined,
      },
      personal,
    );
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(`已複製到 ${shortDate(date)}：「${task.title}」`, "success");
    onDone();
  };

  return (
    <div className="space-y-4">
      <p className="text-[14px] leading-relaxed text-ink-700">
        在選的那天放一個一樣的「{task.title}」，原本的任務不會變。
      </p>
      <div role="radiogroup" aria-label="複製到哪一天" className="-mx-1 -my-1 flex gap-1.5 overflow-x-auto px-1 py-2 [scrollbar-width:none]">
        {quick.map((d) => {
          const x = fromDateKey(d);
          const on = d === date;
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${x.getMonth() + 1} 月 ${x.getDate()} 日 星期${WEEKDAYS[x.getDay()]}`}
              onClick={() => setDate(d)}
              className={cn(
                "flex h-16 w-12 shrink-0 flex-col items-center justify-center rounded-2xl transition-transform active:scale-95",
                on ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-white text-ink-700 shadow-[var(--shadow-card)]",
              )}
            >
              <span className={cn("text-[11px] font-semibold", on ? "text-sea-100" : "text-ink-500")}>{d === addDays(today, 1) ? "明天" : `週${WEEKDAYS[x.getDay()]}`}</span>
              <span className="tabular text-[17px] leading-tight font-bold">{x.getDate()}</span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-[var(--shadow-card)]">
        <CalendarClock size={20} className="shrink-0 text-sea-600" aria-hidden />
        <label htmlFor="copy-date" className="shrink-0 text-[15px] font-semibold text-ink-700">
          其他日期
        </label>
        <input
          id="copy-date"
          type="date"
          value={date}
          min={room.startDate}
          max={room.endDate ?? undefined}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="tabular h-11 min-w-0 flex-1 rounded-xl bg-sand-50 px-3 text-[15px] font-semibold text-ink-900 ring-1 ring-line focus:ring-2 focus:ring-sea-400 focus:outline-none"
        />
      </div>
      {!inJourney && <p className="text-[13px] text-coral-700">這天不在旅程期間內，日期列上看不到。</p>}
      {same && <p className="text-[13px] text-coral-700">這個任務本來就排在這天。</p>}
      <Button block size="lg" disabled={!inJourney || same} onClick={submit}>
        <Copy size={20} />
        複製到 {shortDate(date)}（週{WEEKDAYS[fromDateKey(date).getDay()]}）
      </Button>
    </div>
  );
}
