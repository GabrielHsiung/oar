"use client";

import { Check, CircleAlert, Moon } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/cn";
import { addDays, diffDays, eachDay, fromDateKey } from "@/lib/dates";
import { dayStatus, missedDays } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { DateKey, Room } from "@/lib/types";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

type DayState = "done" | "some" | "none";

/**
 * 日期列上的整段旅程：從第 1 天（開始日）到結束日；沒有結束日就顯示到今天之後 14 天。
 * 還沒開始的旅程也從開始日排起（今天不在裡面）。
 */
export function journeyDays(room: Room, today: DateKey): DateKey[] {
  const last = room.endDate ?? addDays(today > room.startDate ? today : room.startDate, 14);
  if (last < room.startDate) return [room.startDate];
  return eachDay(room.startDate, last);
}

/** 預設選的日期：今天；今天不在旅程裡就選最接近的那天 */
export function defaultDay(days: DateKey[], today: DateKey): DateKey {
  if (days.includes(today)) return today;
  return today < days[0] ? days[0] : days[days.length - 1];
}

/** 旅程第幾天（從 1 開始） */
export const dayNumber = (room: Room, d: DateKey) => diffDays(room.startDate, d) + 1;

/**
 * 任務頁頂部的日期列（像讀經 App）：整段旅程每天一格「第 n 天＋日期」，可橫向捲動；
 * 全部完成打勾、做了一些小圓點、休息日月亮、今天淡藍底、選到的外框。
 * 未來的日子可以點來預覽要做什麼（不能記錄）。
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
  const first = useRef(true);
  const days = useMemo(() => journeyDays(room, today), [room, today]);

  const me = state.currentUserId;
  const statuses = useMemo(() => {
    // 只看那天「該做」的任務（排到那天、有目標），跟連續天數同一套；未來的日子不算
    const out = new Map<DateKey, { status: DayState; resting: boolean }>();
    for (const d of days) {
      if (d > today) {
        out.set(d, { status: "none", resting: false });
        continue;
      }
      const st = dayStatus(state, room.id, me, d);
      out.set(d, { status: st.allDone ? "done" : st.doneCount > 0 || st.anyActivity ? "some" : "none", resting: st.resting });
    }
    return out;
  }, [state, room.id, me, days, today]);

  /** 把選到的那格捲到中間（只動橫向，不會讓整頁跳動） */
  const center = (smooth: boolean) => {
    const el = scroller.current;
    const tile = el?.querySelector<HTMLElement>(`[data-day="${value}"]`);
    if (!el || !tile) return;
    const left = tile.offsetLeft - el.clientWidth / 2 + tile.offsetWidth / 2;
    el.scrollTo({ left: Math.max(0, left), behavior: smooth ? "smooth" : "auto" });
  };
  useLayoutEffect(() => {
    if (!first.current) return;
    first.current = false;
    center(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (first.current) return;
    center(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div
      ref={scroller}
      role="listbox"
      aria-label="選擇日期"
      aria-orientation="horizontal"
      className="relative -mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pt-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {days.map((d) => {
        const date = fromDateKey(d);
        const active = d === value;
        const isToday = d === today;
        const future = d > today;
        const info = statuses.get(d);
        const n = dayNumber(room, d);
        const statusLabel = future
          ? "還沒到"
          : info?.status === "done"
            ? "全部完成"
            : info?.status === "some"
              ? "做了一些"
              : "還沒紀錄";
        return (
          <button
            key={d}
            data-day={d}
            type="button"
            role="option"
            aria-selected={active}
            aria-label={`第 ${n} 天，${date.getMonth() + 1} 月 ${date.getDate()} 日${isToday ? "（今天）" : ""}，${info?.resting ? "休息日，" : ""}${statusLabel}`}
            onClick={() => onChange(d)}
            className={cn(
              "relative flex h-[84px] w-[60px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl transition-transform active:scale-95",
              isToday ? "bg-sea-50" : "bg-white",
              "shadow-[var(--shadow-card)]",
              active && "ring-2 ring-sea-500 ring-inset",
            )}
          >
            <span className={cn("text-[11px] font-semibold", isToday ? "text-sea-600" : "text-ink-500")}>
              {isToday ? "今天" : `週${WEEKDAYS[date.getDay()]}`}
            </span>
            <span className={cn("tabular text-[20px] leading-none font-bold", future ? "text-ink-300" : isToday ? "text-sea-600" : "text-ink-900")}>
              {n}
            </span>
            <span className={cn("tabular text-[11px]", future ? "text-ink-300" : "text-ink-500")}>
              {date.getMonth() + 1}/{date.getDate()}
            </span>
            <span className="flex h-4 items-center justify-center" aria-hidden>
              {info?.status === "done" ? (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-leaf-500 text-white">
                  <Check size={11} strokeWidth={3.5} />
                </span>
              ) : info?.resting ? (
                <Moon size={12} className="text-sun-700" fill="currentColor" />
              ) : info?.status === "some" ? (
                <span className="h-2 w-2 rounded-full bg-sun-400" />
              ) : (
                <span className={cn("h-1.5 w-1.5 rounded-full", future ? "bg-transparent" : "bg-sand-300")} />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * 日期列下方的標題：「30 日中之第 12 日」（沒有結束日：「第 12 天」）＋「錯過 n 天」小標籤，
 * 點小標籤跳到最早錯過的那天。
 */
export function DayHeading({
  room,
  today,
  value,
  onJump,
}: {
  room: Room;
  today: DateKey;
  value: DateKey;
  onJump: (d: DateKey) => void;
}) {
  const { state } = usePrototype();
  const missed = useMemo(() => missedDays(state, room.id, state.currentUserId, today), [state, room.id, today]);
  const n = dayNumber(room, value);
  const total = room.endDate ? diffDays(room.startDate, room.endDate) + 1 : null;
  const future = value > today;
  const date = fromDateKey(value);
  const missedIdx = missed.indexOf(value);

  return (
    <div className="mb-3 flex min-h-11 flex-wrap items-center gap-x-2.5 gap-y-1.5 px-1">
      <h2 className="text-[17px] font-bold text-ink-900">
        {total ? (
          <>
            <span className="tabular">{total}</span> 日中之第 <span className="tabular">{n}</span> 日
          </>
        ) : (
          <>
            第 <span className="tabular">{n}</span> 天
          </>
        )}
        <span className="ml-2 text-[13px] font-medium text-ink-500">
          {date.getMonth() + 1}/{date.getDate()}（{WEEKDAYS[date.getDay()]}）{future ? "・預覽" : ""}
        </span>
      </h2>
      {missed.length > 0 && (
        <button
          type="button"
          onClick={() => onJump(missedIdx >= 0 && missedIdx < missed.length - 1 ? missed[missedIdx + 1] : missed[0])}
          aria-label={`錯過 ${missed.length} 天，點一下跳到${missedIdx >= 0 && missedIdx < missed.length - 1 ? "下一個" : "最早"}錯過的那天`}
          className="relative inline-flex h-8 items-center gap-1 rounded-full bg-coral-100 px-3 text-[13px] font-semibold text-coral-700 transition-transform after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] active:scale-95"
        >
          <CircleAlert size={14} aria-hidden />
          錯過 <span className="tabular">{missed.length}</span> 天
        </button>
      )}
    </div>
  );
}
