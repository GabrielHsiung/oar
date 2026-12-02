"use client";

import { ChartNoAxesColumn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Card, IconTile } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { formatDateLong, fromDateKey, todayKey } from "@/lib/dates";
import { formatAmount } from "@/lib/format";
import type { DayPoint } from "@/lib/selectors";
import type { DateKey } from "@/lib/types";
import { CardHeader } from "./CardHeader";
import { reached } from "./compute";

type Kind = "reached" | "partial" | "empty";

/**
 * 每日長條圖卡片（純 CSS）。一根一天，虛線是目標。
 * 達標＝leaf、有做但未達＝sea-300、休息日或沒紀錄＝sand。點一根，上方出現當日數值小標籤。
 * 只在卡片內橫向捲動，不會撐出整頁的橫向捲軸。
 */
export function DailyBars({ title, points, restDates, unit }: { title: string; points: DayPoint[]; restDates: DateKey[]; unit: string }) {
  const today = todayKey();
  const rest = new Set(restDates);
  const [selected, setSelected] = useState<DateKey | null>(points.at(-1)?.date ?? null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  if (!points.length) {
    return (
      <Card>
        <CardHeader icon={ChartNoAxesColumn} title={title} />
        <p className="mt-3 text-[13px] text-ink-500">旅程開始後會出現每天的紀錄</p>
      </Card>
    );
  }

  const target = points[0].target;
  const max = Math.max(target * 1.25, ...points.map((p) => p.value), 1);
  const kindOf = (p: DayPoint): Kind => (reached(p) ? "reached" : rest.has(p.date) || p.value === 0 ? "empty" : "partial");
  const sel = points.find((p) => p.date === selected) ?? points[points.length - 1];

  return (
    <Card className="min-w-0 overflow-hidden">
      <div className="flex items-center gap-3">
        <IconTile icon={ChartNoAxesColumn} tone="sea" size="sm" />
        <h2 className="min-w-0 flex-1 truncate text-[16px] font-bold text-ink-900">{title}</h2>
      </div>

      <div ref={scroller} className="-mx-4 mt-2 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
        <div className="w-max px-8 pt-8">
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
                  aria-label={`${formatDateLong(p.date)}：${dayText(p, rest.has(p.date), p.date === today, unit)}`}
                  className={cn("flex h-full w-6 items-end rounded-t-lg", active && "bg-sea-50")}
                >
                  <span
                    className={cn(
                      "relative block w-full rounded-t-lg transition-[height] duration-300",
                      kind === "reached" && "bg-leaf-500",
                      kind === "partial" && "bg-sea-300",
                      kind === "empty" && "bg-sand-300",
                      active && "ring-2 ring-sea-500 ring-offset-1",
                    )}
                    style={{ height: p.value > 0 ? `max(4px, ${(p.value / max) * 100}%)` : "4px" }}
                  >
                    {active && (
                      <span className="tabular absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 rounded-full bg-ink-900 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white">
                        {rest.has(p.date) && p.value === 0 ? "休息" : formatAmount(p.value, unit)}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 flex gap-1.5" aria-hidden>
            {points.map((p) => (
              <span
                key={p.date}
                className={cn("w-6 text-center text-[10px] tabular", p.date === sel.date ? "font-bold text-ink-900" : "text-ink-500")}
              >
                {p.date === today ? "今" : fromDateKey(p.date).getDate()}
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {formatDateLong(sel.date)}，{dayText(sel, rest.has(sel.date), sel.date === today, unit)}
      </p>

      <ul className="mt-3 flex flex-wrap gap-1.5">
        <Legend dot="bg-leaf-500">達標</Legend>
        <Legend dot="bg-sea-300">有做</Legend>
        <Legend dot="bg-sand-300">休息／無</Legend>
        {target > 0 && (
          <li className="inline-flex items-center gap-1.5 rounded-full bg-sand-100 px-2.5 py-1 text-[12px] font-medium text-ink-700">
            <span className="w-3.5 border-t-2 border-dashed border-ink-300" aria-hidden />
            {formatAmount(target, unit)}
          </li>
        )}
      </ul>
    </Card>
  );
}

function dayText(p: DayPoint, isRest: boolean, isToday: boolean, unit: string): string {
  const amount = formatAmount(p.value, unit);
  if (reached(p)) return `${amount}，達標`;
  if (isRest) return p.value > 0 ? `${amount}（休息日）` : "休息日";
  if (p.value === 0) return isToday ? "今天還沒有紀錄" : "沒有紀錄";
  return p.target > 0 ? `${amount}／目標 ${formatAmount(p.target, unit)}` : amount;
}

function Legend({ dot, children }: { dot: string; children: React.ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full bg-sand-100 px-2.5 py-1 text-[12px] font-medium text-ink-700">
      <span className={cn("h-2 w-2 rounded-full", dot)} aria-hidden />
      {children}
    </li>
  );
}
