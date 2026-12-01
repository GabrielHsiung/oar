"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { formatDateLong, fromDateKey, todayKey } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import type { DayPoint } from "@/lib/selectors";
import type { DateKey } from "@/lib/types";
import { reached } from "./compute";

type Kind = "reached" | "partial" | "empty";

/**
 * 每日長條圖（純 CSS）。一根一天，虛線是目標。
 * 達標＝leaf、有做但未達＝sea-300、休息日或沒紀錄＝sand。點一根看當天數值。
 */
export function DailyBars({ points, restDates, unit }: { points: DayPoint[]; restDates: DateKey[]; unit: string }) {
  const today = todayKey();
  const rest = new Set(restDates);
  const [selected, setSelected] = useState<DateKey | null>(points.at(-1)?.date ?? null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  if (!points.length) return <p className="text-[13px] text-ink-500">旅程開始後，這裡會出現每天的紀錄。</p>;

  const target = points[0].target;
  const max = Math.max(target * 1.25, ...points.map((p) => p.value), 1);
  const kindOf = (p: DayPoint): Kind => (reached(p) ? "reached" : rest.has(p.date) || p.value === 0 ? "empty" : "partial");
  const sel = points.find((p) => p.date === selected) ?? points[points.length - 1];

  return (
    <div>
      <div ref={scroller} className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">
        <div className="w-max">
          <div className="relative flex h-32 items-end gap-1.5">
            {target > 0 && (
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink-300"
                style={{ bottom: `${(target / max) * 100}%` }}
                aria-hidden
              />
            )}
            {points.map((p) => {
              const kind = kindOf(p);
              const active = p.date === sel.date;
              return (
                <button
                  key={p.date}
                  type="button"
                  onClick={() => setSelected(p.date)}
                  aria-pressed={active}
                  aria-label={`${formatDateLong(p.date)}：${formatAmount(p.value, unit)}`}
                  className={cn("flex h-full w-5 items-end rounded-t-md", active && "bg-sea-50")}
                >
                  <span
                    className={cn(
                      "block w-full rounded-t-md",
                      kind === "reached" && "bg-leaf-500",
                      kind === "partial" && "bg-sea-300",
                      kind === "empty" && "bg-sand-300",
                    )}
                    style={{ height: p.value > 0 ? `max(4px, ${(p.value / max) * 100}%)` : "4px" }}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex gap-1.5" aria-hidden>
            {points.map((p) => (
              <span
                key={p.date}
                className={cn(
                  "w-5 text-center text-[10px] tabular",
                  p.date === sel.date ? "font-semibold text-ink-900" : "text-ink-500",
                )}
              >
                {p.date === today ? "今" : fromDateKey(p.date).getDate()}
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-3 text-[15px] text-ink-700" aria-live="polite">
        <span className="text-ink-500">{formatDateLong(sel.date)}</span>　{dayText(sel, rest.has(sel.date), sel.date === today, unit)}
      </p>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-500">
        <Legend className="bg-leaf-500">達標</Legend>
        <Legend className="bg-sea-300">有做，未達目標</Legend>
        <Legend className="bg-sand-300">休息日／沒紀錄</Legend>
        {target > 0 && (
          <li className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t border-dashed border-ink-300" aria-hidden />
            目標 {formatAmount(target, unit)}
          </li>
        )}
      </ul>
    </div>
  );
}

function dayText(p: DayPoint, isRest: boolean, isToday: boolean, unit: string): string {
  const amount = formatAmount(p.value, unit);
  if (reached(p)) return `${amount}，達標`;
  if (isRest) return p.value > 0 ? `${amount}（休息日）` : "休息日";
  if (p.value === 0) return isToday ? "今天還沒有紀錄" : "沒有紀錄";
  return p.target > 0 ? `${amount}／目標 ${formatAmount(p.target, unit)}` : amount;
}

function Legend({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span className={cn("h-2.5 w-2.5 rounded-sm", className)} aria-hidden />
      {children}
    </li>
  );
}
