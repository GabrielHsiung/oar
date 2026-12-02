"use client";

import { CalendarHeart, ChevronRight, ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { IconTile, Pill } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { roomQuizzes, weekReview } from "@/lib/selectors";
import { usePrototype } from "@/lib/store/prototype-store";
import type { ID } from "@/lib/types";
import { pendingQuizzes, previousReview, resolveWeek, summarySentence, weekNumber } from "./compute";

/**
 * 房間首頁／進度頁用的小卡：「第 n 週回顧」＋一句總結＋待作答小測驗提醒。
 * showQuizCount：額外顯示房間小測驗總數（進度頁用）。
 */
export function ReviewCard({ roomId, showQuizCount = false, className }: { roomId: ID; showQuizCount?: boolean; className?: string }) {
  const { state } = usePrototype();
  const { weeks, week } = resolveWeek(state, roomId, null);
  if (!week) return null;
  const review = weekReview(state, roomId, week);
  if (!review) return null;
  const pending = pendingQuizzes(state, roomId).length;
  const total = roomQuizzes(state, roomId).length;
  const no = weekNumber(weeks, week);
  const sentence = summarySentence(review, previousReview(state, roomId, review));

  return (
    <Link
      href={`/r/${roomId}/review`}
      className={cn("press anim-in block rounded-3xl bg-white p-4 shadow-[var(--shadow-card)]", className)}
      aria-label={`第 ${no} 週回顧。${sentence}${pending ? `有 ${pending} 份小測驗等你` : ""}`}
    >
      <div className="flex items-center gap-3">
        <IconTile icon={CalendarHeart} tone="coral" />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold text-ink-900">第 {no} 週回顧</p>
          <p className="truncate text-[13px] text-ink-500">{sentence}</p>
        </div>
        <ChevronRight size={20} className="shrink-0 text-ink-300" aria-hidden />
      </div>
      {(pending > 0 || (showQuizCount && total > 0)) && (
        <div className="mt-3 flex flex-wrap gap-2 pl-14">
          {pending > 0 && (
            <Pill tone="sun" icon={ClipboardCheck}>
              有 {pending} 份小測驗等你
            </Pill>
          )}
          {showQuizCount && total > 0 && <Pill tone="sand">共 {total} 份小測驗／反思</Pill>}
        </div>
      )}
    </Link>
  );
}
