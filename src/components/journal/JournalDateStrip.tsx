"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { eachDay, formatDateLong, fromDateKey, todayKey } from "@/lib/dates";
import type { DateKey } from "@/lib/types";

const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

/**
 * 旅程日期列：橫向捲動，有紀錄的日子下面有小點。點一下只看那天，再點一下回到全部。
 */
export function JournalDateStrip({
  start,
  end,
  marked,
  selected,
  onSelect,
}: {
  start: DateKey;
  end: DateKey;
  marked: Set<DateKey>;
  selected: DateKey | null;
  onSelect: (d: DateKey | null) => void;
}) {
  const today = todayKey();
  const last = end < today ? end : today;
  const days = last >= start ? eachDay(start, last) : [];
  const scroller = useRef<HTMLDivElement>(null);

  // 一開始捲到最右邊（最近的日子）
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  if (!days.length) return null;

  return (
    <div ref={scroller} className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">
      <ul className="flex w-max gap-1" aria-label="依日期回顧">
        {days.map((d) => {
          const has = marked.has(d);
          const active = selected === d;
          return (
            <li key={d}>
              <button
                type="button"
                disabled={!has}
                aria-pressed={active}
                aria-label={`${formatDateLong(d)}${has ? "，有紀錄" : "，沒有紀錄"}`}
                onClick={() => onSelect(active ? null : d)}
                className={cn(
                  "flex h-14 w-10 flex-col items-center justify-center gap-1 rounded-xl text-[13px] tabular",
                  active ? "bg-sea-500 text-white" : has ? "text-ink-700 hover:bg-sand-100" : "text-ink-300",
                  d === today && !active && "ring-1 ring-sea-200",
                )}
              >
                <span className="text-[11px] leading-none opacity-80">{d === today ? "今" : WEEK[fromDateKey(d).getDay()]}</span>
                <span className="leading-none">{fromDateKey(d).getDate()}</span>
                <span className={cn("h-1 w-1 rounded-full", has ? (active ? "bg-white" : "bg-sea-400") : "bg-transparent")} aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
