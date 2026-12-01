"use client";

import { PenLine } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** 今天的書寫入口：還沒寫時是一個安靜的入口，寫過了就只留一句和「再寫一則」 */
export function TodayPrompt({ writtenToday, onWrite }: { writtenToday: number; onWrite: () => void }) {
  if (writtenToday > 0) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-ink-500">今天已經留下 {writtenToday} 則紀錄。</p>
        <Button variant="ghost" size="sm" onClick={onWrite}>
          <PenLine size={18} />
          再寫一則
        </Button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onWrite}
      className="flex w-full items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-sea-200 px-4 py-4 text-left hover:bg-sea-50"
    >
      <PenLine size={20} className="shrink-0 text-sea-500" />
      <span className="min-w-0">
        <span className="block text-[15px] text-ink-700">今天想留下點什麼嗎？</span>
        <span className="block text-[13px] text-ink-500">一句話也可以。不用每天都寫。</span>
      </span>
    </button>
  );
}
