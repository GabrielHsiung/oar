"use client";

import { Check, CircleDashed, Footprints, Moon, Sailboat, Star } from "lucide-react";
import { CountUp } from "@/components/motion";
import { Flame } from "@/components/streak/Flame";
import { Card, IconTile } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { formatDateLong, formatDateShort, fromDateKey, todayKey } from "@/lib/dates";
import { formatAmount, formatMinutes } from "@/lib/format";
import type { WeekReview } from "@/lib/selectors";
import type { DateKey } from "@/lib/types";
import type { ReviewDayKind } from "./compute";

const WEEKDAY = ["日", "一", "二", "三", "四", "五", "六"];

const DOT: Record<ReviewDayKind, { cls: string; label: string }> = {
  done: { cls: "bg-leaf-500 text-white", label: "出航（完成任務）" },
  active: { cls: "bg-leaf-100 text-leaf-600", label: "有紀錄" },
  rest: { cls: "bg-sand-200 text-ink-500", label: "休息" },
  empty: { cls: "bg-white text-ink-300 ring-1 ring-line", label: "沒有紀錄" },
  pending: { cls: "border-2 border-dashed border-sea-300 bg-white text-sea-500", label: "今天還沒做" },
  none: { cls: "bg-transparent text-ink-300", label: "不在旅程裡" },
};

/** 7 顆圓點：這週每天 */
export function WeekDots({ dots }: { dots: { date: DateKey; kind: ReviewDayKind }[] }) {
  const today = todayKey();
  return (
    <ol className="grid grid-cols-7 gap-1.5">
      {dots.map(({ date, kind }) => (
        <li key={date} className="flex flex-col items-center gap-1">
          <span
            className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full", DOT[kind].cls)}
            role="img"
            aria-label={`${formatDateLong(date)}：${DOT[kind].label}`}
          >
            {kind === "done" && <Check size={18} strokeWidth={3} />}
            {kind === "active" && <Footprints size={16} />}
            {kind === "rest" && <Moon size={16} />}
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

/** 我的這週：出航天數、有紀錄天數、每個任務的量、最好的一天、連續天數 */
export function MyWeek({
  review,
  dots,
  streak,
  streakLit,
  showStreak,
}: {
  review: WeekReview;
  dots: { date: DateKey; kind: ReviewDayKind }[];
  streak: number;
  streakLit: boolean;
  showStreak: boolean;
}) {
  return (
    <Card className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-leaf-50 px-1 py-3">
          <div className="text-[26px] leading-none font-extrabold text-leaf-600">
            <CountUp value={review.myDoneDays} />
          </div>
          <div className="mt-1.5 text-[12px] text-ink-500">出航天數</div>
        </div>
        <div className="rounded-2xl bg-sea-50 px-1 py-3">
          <div className="text-[26px] leading-none font-extrabold text-sea-600">
            <CountUp value={review.myActiveDays} />
          </div>
          <div className="mt-1.5 text-[12px] text-ink-500">有紀錄天數</div>
        </div>
        <div className="rounded-2xl bg-sand-100 px-1 py-3">
          {showStreak ? (
            <>
              <div className="flex items-center justify-center gap-0.5 text-[26px] leading-none font-extrabold text-coral-700">
                <Flame lit={streakLit} size={24} />
                <CountUp value={streak} />
              </div>
              <div className="mt-1.5 text-[12px] text-ink-500">目前連續</div>
            </>
          ) : (
            <>
              <div className="text-[26px] leading-none font-extrabold text-ink-700">
                <CountUp value={review.days.length} />
              </div>
              <div className="mt-1.5 text-[12px] text-ink-500">旅程天數</div>
            </>
          )}
        </div>
      </div>

      <WeekDots dots={dots} />

      {(review.myTotals.length > 0 || review.bestDay) && (
        <ul className="space-y-2 border-t border-line pt-3">
          {review.myTotals.map(({ task, total }) => (
            <li key={task.id} className="flex items-center gap-3">
              <IconTile icon={Sailboat} tone="sea" size="sm" />
              <span className="min-w-0 flex-1 truncate text-[15px] text-ink-700">{task.title}</span>
              <span className="tabular text-[15px] font-bold text-ink-900">{formatAmount(total, task.unit)}</span>
            </li>
          ))}
          {review.bestDay && (
            <li className="flex items-center gap-3">
              <IconTile icon={Star} tone="sun" size="sm" />
              <span className="min-w-0 flex-1 truncate text-[15px] text-ink-700">最用心的一天 · {formatDateShort(review.bestDay.date)}</span>
              <span className="tabular text-[15px] font-bold text-ink-900">{formatMinutes(review.bestDay.minutes)}</span>
            </li>
          )}
        </ul>
      )}
    </Card>
  );
}
