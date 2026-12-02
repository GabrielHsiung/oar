"use client";

import { RotateCcw, Target } from "lucide-react";
import { useState } from "react";
import { Pill } from "@/components/ui/App";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatAmount, formatMinutes } from "@/lib/format";
import { personalTarget } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { Room, Task } from "@/lib/types";

const TIME_QUICK = [15, 30, 60, 90];

function quantityQuick(base: number): number[] {
  if (base <= 0) return [1, 5, 10, 20];
  const xs = [Math.round(base / 2), base, Math.round(base * 1.5), base * 2].filter((n) => n > 0);
  return [...new Set(xs)];
}

/** 「我的每日目標」：每個人可以有不同的量（setPersonalGoal） */
export function GoalSheet({ open, onClose, room, task }: { open: boolean; onClose: () => void; room: Room; task: Task }) {
  return (
    <Sheet open={open} onClose={onClose} title={`我的目標・${task.title}`}>
      {open && <GoalForm room={room} task={task} onDone={onClose} />}
    </Sheet>
  );
}

function GoalForm({ room, task, onDone }: { room: Room; task: Task; onDone: () => void }) {
  const { state, actions } = usePrototype();
  const toast = useToast();
  const current = personalTarget(state, task, state.currentUserId);
  const [value, setValue] = useState(current > 0 ? String(current) : "");
  const isTime = task.trackingType === "time";
  const unit = isTime ? "分鐘" : task.unit;
  const num = Number(value.trim());
  const valid = value.trim() !== "" && Number.isFinite(num) && num >= 0;
  const fmt = (n: number) => (isTime ? formatMinutes(n) : formatAmount(n, task.unit));
  const quick = isTime ? TIME_QUICK : quantityQuick(task.targetValue);
  const period = task.targetPeriod === "weekly" ? "每週" : task.targetPeriod === "total" ? "總計" : "每天";

  const save = (n: number, msg?: string) => {
    const r = actions.setPersonalGoal(task.id, n);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(msg ?? `我的目標：${period} ${fmt(n)}`, "success");
    onDone();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) save(num);
      }}
      className="space-y-4"
    >
      <div className="flex flex-wrap gap-2">
        <Pill icon={Target} tone="sun">
          {period}
        </Pill>
        {task.targetValue > 0 && (
          <Pill tone="sand">
            預設 {fmt(task.targetValue)}
          </Pill>
        )}
        {room.goalMode === "individual" && (
          <Pill tone="sea">各自目標</Pill>
        )}
      </div>

      <div className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2 shadow-[var(--shadow-card)]">
        <input
          aria-label={`我的目標（${unit}）`}
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          autoFocus
          placeholder="0"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="tabular h-14 min-w-0 flex-1 bg-transparent text-[36px] font-bold text-ink-900 placeholder:text-ink-300 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <span className="text-[15px] font-medium text-ink-500">{unit}</span>
      </div>

      <div className="flex gap-2">
        {quick.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setValue(String(n))}
            className={cn(
              "tabular h-12 flex-1 rounded-full text-[15px] font-semibold transition-transform active:scale-95",
              num === n ? "bg-sea-500 text-white" : "bg-sea-50 text-sea-600",
            )}
          >
            {isTime ? (n >= 60 ? `${n / 60} 時` : `${n} 分`) : n}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        {task.targetValue > 0 && current !== task.targetValue && (
          <Button variant="secondary" size="lg" className="shrink-0" onClick={() => save(task.targetValue, "已改回預設目標")}>
            <RotateCcw size={18} />
            預設
          </Button>
        )}
        <Button type="submit" block size="lg" disabled={!valid}>
          <Target size={20} />
          {valid ? `${period} ${fmt(num)}` : "設定目標"}
        </Button>
      </div>
    </form>
  );
}
