"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { addDays, formatDateShort, todayKey } from "@/lib/dates";
import { weekOf } from "@/lib/selectors";
import type { DateKey } from "@/lib/types";

/** 週次切換：左右箭頭＋可橫滑的週次膠囊（舊→新） */
export function WeekSwitcher({ weeks, value, onChange }: { weeks: DateKey[]; value: DateKey; onChange: (week: DateKey) => void }) {
  const ordered = [...weeks].reverse();
  const idx = ordered.indexOf(value);
  const current = weekOf(todayKey())[0];
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [value]);

  const label = (w: DateKey) => (w === current ? "本週" : `第 ${ordered.indexOf(w) + 1} 週`);

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label="上一週"
        disabled={idx <= 0}
        onClick={() => onChange(ordered[idx - 1])}
        className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-700 shadow-[var(--shadow-card)] disabled:opacity-40"
      >
        <ChevronLeft size={20} />
      </button>
      <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1"
        style={{ scrollbarWidth: "none" }} role="tablist" aria-label="選擇週次">
        {ordered.map((w) => {
          const active = w === value;
          return (
            <button
              key={w}
              ref={active ? activeRef : undefined}
              type="button"
              role="tab"
              aria-selected={active}
              title={`${formatDateShort(w)}–${formatDateShort(addDays(w, 6))}`}
              onClick={() => onChange(w)}
              className={cn(
                "press h-10 shrink-0 rounded-full px-3.5 text-[14px] font-semibold whitespace-nowrap",
                active ? "bg-sea-500 text-white shadow-[var(--shadow-card)]" : "bg-white text-ink-700 ring-1 ring-line",
              )}
            >
              {label(w)}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        aria-label="下一週"
        disabled={idx < 0 || idx >= ordered.length - 1}
        onClick={() => onChange(ordered[idx + 1])}
        className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-700 shadow-[var(--shadow-card)] disabled:opacity-40"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
}
