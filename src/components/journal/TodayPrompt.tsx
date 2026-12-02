"use client";

import { CircleCheck, NotebookPen, Plus } from "lucide-react";
import { Card, CircleButton, IconTile } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import { JOURNAL_PROMPTS, type JournalPrompt } from "./prompts";

/**
 * 今天的書寫入口。還沒寫：柔和 sea 卡片＋四個圖示提示（點了直接開書寫並帶入提示）。
 * 寫過了：一列小卡＋「再寫一則」圓鈕。
 */
export function TodayPrompt({ writtenToday, onWrite }: { writtenToday: number; onWrite: (prompt?: JournalPrompt) => void }) {
  if (writtenToday > 0) {
    return (
      <Card className="flex items-center gap-3">
        <IconTile icon={CircleCheck} tone="leaf" />
        <p className="min-w-0 flex-1 text-[15px] font-semibold text-ink-900">今天已寫 {writtenToday} 則</p>
        <CircleButton icon={Plus} label="再寫一則" tone="sea" onClick={() => onWrite()} />
      </Card>
    );
  }

  return (
    <Card className="bg-sea-50 shadow-none">
      <button type="button" onClick={() => onWrite()} className="flex w-full items-center gap-3 text-left active:opacity-70">
        <IconTile icon={NotebookPen} tone="sea" size="xl" solid />
        <span className="min-w-0">
          <span className="block text-[17px] font-bold text-ink-900">今天想留下什麼？</span>
          <span className="block text-[13px] text-ink-500">一句話也可以</span>
        </span>
      </button>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {JOURNAL_PROMPTS.map((p) => (
          <PromptChip key={p.label} prompt={p} onClick={() => onWrite(p)} />
        ))}
      </div>
    </Card>
  );
}

/** 圖示提示膠囊（今天卡片與書寫 Sheet 共用） */
export function PromptChip({ prompt, onClick, className }: { prompt: JournalPrompt; onClick: () => void; className?: string }) {
  const Icon = prompt.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-12 items-center gap-2 rounded-full bg-white px-3 text-[14px] font-medium text-ink-900 shadow-[var(--shadow-card)] transition-transform active:scale-[0.97]",
        className,
      )}
    >
      <IconTile icon={Icon} tone={prompt.tone} size="sm" className="rounded-full" />
      <span className="truncate">{prompt.label}</span>
    </button>
  );
}
