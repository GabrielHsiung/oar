"use client";

import { Check, CircleDashed, Moon, X } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { addDays, fromDateKey, todayKey } from "@/lib/dates";
import { dayStatus, getRoom, roomStreak } from "@/lib/selectors";
import { dayCounts } from "@/lib/streak-celebrate";
import { EncourageLine } from "@/components/encourage/Encourage";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, ID, PrototypeState } from "@/lib/types";
import { Flame } from "./Flame";

export type WeekDayKind = "done" | "rest" | "missed" | "pending" | "none";

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];

/** 最近 7 天（含今天）每一天在連續天數裡的狀態 */
export function lastWeek(s: PrototypeState, roomId: ID, userId: ID = s.currentUserId): { date: DateKey; kind: WeekDayKind }[] {
  const room = getRoom(s, roomId);
  const today = todayKey();
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    if (!room || date < room.startDate || (room.endDate !== null && date > room.endDate)) return { date, kind: "none" as const };
    const st = dayStatus(s, roomId, userId, date);
    let kind: WeekDayKind;
    if (dayCounts(st)) kind = "done";
    else if (st.resting || st.total === 0) kind = "rest";
    else if (date === today) kind = "pending";
    else kind = "missed";
    return { date, kind };
  });
}

const DOT: Record<WeekDayKind, { cls: string; label: string }> = {
  done: { cls: "bg-coral-100", label: "完成" },
  rest: { cls: "bg-sand-200 text-ink-500", label: "休息／沒排任務" },
  missed: { cls: "bg-white text-ink-300 ring-1 ring-line", label: "沒完成" },
  pending: { cls: "border-2 border-dashed border-sea-300 bg-white text-sea-500", label: "今天還沒做" },
  none: { cls: "bg-transparent text-ink-300", label: "旅程外" },
};

/** 7 顆圓點：最近一週 */
export function WeekRow({ days }: { days: { date: DateKey; kind: WeekDayKind }[] }) {
  const today = todayKey();
  return (
    <ol className="grid grid-cols-7 gap-1.5">
      {days.map(({ date, kind }) => (
        <li key={date} className="flex flex-col items-center gap-1">
          <span
            className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full", DOT[kind].cls)}
            role="img"
            aria-label={`${date}：${DOT[kind].label}`}
          >
            {kind === "done" && <Flame lit size={22} />}
            {kind === "rest" && <Moon size={16} />}
            {kind === "missed" && <X size={16} />}
            {kind === "pending" && <CircleDashed size={18} />}
          </span>
          <span className={cn("text-[12px]", date === today ? "font-bold text-ink-900" : "text-ink-500")}>
            {date === today ? "今天" : WEEKDAY[fromDateKey(date).getDay()]}
          </span>
        </li>
      ))}
    </ol>
  );
}

const RULES = [
  { icon: Check, text: "每天完成至少一個該做的任務，就 +1" },
  { icon: Moon, text: "休息日、沒排任務的日子不會斷" },
  { icon: CircleDashed, text: "今天還沒做不會斷，睡前完成就好" },
];

/** 點火焰打開：說明規則＋最近 7 天 */
export function StreakSheet({ roomId, open, onClose }: { roomId: ID | null; open: boolean; onClose: () => void }) {
  const { state } = usePrototype();
  const room = roomId ? getRoom(state, roomId) : undefined;
  const days = room ? roomStreak(state, room.id) : 0;
  const week = room ? lastWeek(state, room.id) : [];
  const lit = week.length > 0 && week[week.length - 1].kind === "done";

  return (
    <Sheet open={open} onClose={onClose} title="連續天數">
      {room && (
        <div>
          <div className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-[var(--shadow-card)]">
            <span className={cn("inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-[1.4rem]", lit ? "bg-coral-100" : "bg-sand-100")}>
              <Flame lit={lit} size={40} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="tabular text-[26px] leading-tight font-extrabold text-ink-900">連續 {days} 天</p>
              <p className="text-[13px] leading-snug text-ink-500">
                {room.name} · {lit ? "今天的火已經點亮了" : days > 0 ? "今天完成一個任務，火就會亮" : "今天完成一個任務，點燃第一天"}
              </p>
            </div>
          </div>

          <p className="mt-5 mb-2 text-[13px] font-semibold text-ink-700">最近 7 天</p>
          <WeekRow days={week} />

          <ul className="mt-5 space-y-2.5">
            {RULES.map((r) => (
              <li key={r.text} className="flex items-center gap-2.5 text-[15px] text-ink-700">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sand-200 text-ink-700" aria-hidden>
                  <r.icon size={16} strokeWidth={2.4} />
                </span>
                {r.text}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-ink-500">每個房間各自計算；每個人只看自己的連續天數，不排名。</p>
          <EncourageLine ctx="daily" className="mx-auto mt-6 block" />
        </div>
      )}
    </Sheet>
  );
}
