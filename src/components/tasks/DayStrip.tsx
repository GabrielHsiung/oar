"use client";

import { Moon } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/cn";
import { eachDay, fromDateKey } from "@/lib/dates";
import { dayStatus } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room } from "@/lib/types";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

type DayState = "done" | "some" | "none";

/** 旅程中可以選的日期：開始日到今天（或結束日），還沒開始就只有今天 */
export function journeyDays(room: Room, today: DateKey): DateKey[] {
  const last = room.endDate !== null && room.endDate < today ? room.endDate : today;
  if (last < room.startDate) return [today];
  return eachDay(room.startDate, last);
}

/**
 * 任務頁頂部的週條：從旅程開始到今天，可橫向捲動，預設捲到最右。
 * 每天下方小圓點：全部達標 leaf、做了一些 sun、沒做灰；休息日顯示月亮。
 */
export function DayStrip({
  room,
  today,
  value,
  onChange,
}: {
  room: Room;
  today: DateKey;
  value: DateKey;
  onChange: (d: DateKey) => void;
}) {
  const { state } = usePrototype();
  const scroller = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  const first = useRef(true);
  const days = useMemo(() => journeyDays(room, today), [room, today]);

  const me = state.currentUserId;
  const statuses = useMemo(() => {
    // 只看那天「該做」的任務（排到那天、有目標），跟連續天數同一套
    const out = new Map<DateKey, { status: DayState; resting: boolean }>();
    for (const d of days) {
      const st = dayStatus(state, room.id, me, d);
      out.set(d, { status: st.allDone ? "done" : st.doneCount > 0 || st.anyActivity ? "some" : "none", resting: st.resting });
    }
    return out;
  }, [state, room.id, me, days]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (first.current) {
      first.current = false;
      el.scrollLeft = el.scrollWidth;
      return;
    }
    selected.current?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }, [value]);

  return (
    <div
      ref={scroller}
      role="listbox"
      aria-label="選擇日期"
      aria-orientation="horizontal"
      className="-mx-4 mb-3 flex snap-x gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {days.map((d) => {
        const date = fromDateKey(d);
        const active = d === value;
        const isToday = d === today;
        const info = statuses.get(d);
        const top = date.getDate() === 1 || d === days[0] ? `${date.getMonth() + 1}月` : WEEKDAYS[date.getDay()];
        const statusLabel = info?.status === "done" ? "全部達標" : info?.status === "some" ? "做了一些" : "還沒紀錄";
        return (
          <button
            key={d}
            ref={active ? selected : undefined}
            type="button"
            role="option"
            aria-selected={active}
            aria-label={`${date.getMonth() + 1} 月 ${date.getDate()} 日${isToday ? "（今天）" : ""}，${info?.resting ? "休息日，" : ""}${statusLabel}`}
            onClick={() => onChange(d)}
            className={cn(
              "flex h-[76px] w-12 shrink-0 snap-end flex-col items-center justify-center gap-1 rounded-2xl transition-transform active:scale-95",
              active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-white text-ink-900 shadow-[var(--shadow-card)]",
            )}
          >
            <span className={cn("text-[11px] font-medium", active ? "text-sea-100" : isToday ? "text-sea-600" : "text-ink-500")}>
              {isToday ? "今天" : top}
            </span>
            <span className="tabular text-[18px] leading-none font-bold">{date.getDate()}</span>
            <span className="flex h-3 items-center justify-center" aria-hidden>
              {info?.resting && info.status === "none" ? (
                <Moon size={11} className={active ? "text-white" : "text-sun-700"} fill="currentColor" />
              ) : (
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    info?.status === "done"
                      ? active
                        ? "bg-white"
                        : "bg-leaf-500"
                      : info?.status === "some"
                        ? "bg-sun-400"
                        : active
                          ? "bg-white/40"
                          : "bg-sand-300",
                  )}
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
