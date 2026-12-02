"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { eachDay, formatDateLong, fromDateKey, todayKey } from "@/lib/dates";
import type { DateKey } from "@/lib/types";

const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

/**
 * 日曆 App 式的日期條：橫向捲動的圓角日期，有紀錄的日子下面有點，今天高亮。
 * 點一下只看那天，再點一下回到全部。放在 Card 裡，只在卡片內捲動。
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
    <div ref={scroller} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex w-max gap-1.5" aria-label="依日期回顧">
        {days.map((d) => {
          const has = marked.has(d);
          const active = selected === d;
          const isToday = d === today;
          return (
            <li key={d}>
              <button
                type="button"
                disabled={!has}
                aria-pressed={active}
                aria-label={`${formatDateLong(d)}${has ? "，有紀錄" : "，沒有紀錄"}`}
                onClick={() => onSelect(active ? null : d)}
                className={cn(
                  "flex h-[4.25rem] w-11 flex-col items-center justify-center gap-1 rounded-2xl tabular transition-transform active:scale-95",
                  active
                    ? "bg-sea-500 text-white shadow-[var(--shadow-card)]"
                    : isToday
                      ? "bg-sea-100 text-sea-700"
                      : has
                        ? "text-ink-900"
                        : "text-ink-300",
                )}
              >
                <span className="text-[11px] leading-none font-medium opacity-80">{isToday ? "今" : WEEK[fromDateKey(d).getDay()]}</span>
                <span className="text-[17px] leading-none font-bold">{fromDateKey(d).getDate()}</span>
                <span
                  className={cn("h-1.5 w-1.5 rounded-full", has ? (active ? "bg-white" : "bg-sea-500") : "bg-transparent")}
                  aria-hidden
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
