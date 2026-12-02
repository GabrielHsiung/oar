"use client";

import { Check, CircleOff, User, UserPlus, Users, type LucideIcon } from "lucide-react";
import { IconTile, type Tone } from "@/components/ui/App";
import { cn } from "@/lib/cn";
import type { GoalMode } from "@/lib/types";

export const GOAL_MODES: { mode: GoalMode; Icon: LucideIcon; tone: Tone; label: string; hint: string }[] = [
  { mode: "total", Icon: Users, tone: "sea", label: "一起累積", hint: "大家加總" },
  { mode: "per_member", Icon: UserPlus, tone: "leaf", label: "每人 × 人數", hint: "人多目標多" },
  { mode: "individual", Icon: User, tone: "sun", label: "各自目標", hint: "完成率平均" },
  { mode: "none", Icon: CircleOff, tone: "sand", label: "不設共同目標", hint: "各自前進" },
];

/** 目標模式：四張大圖示卡（2×2） */
export function GoalModePicker({ value, onChange }: { value: GoalMode; onChange: (m: GoalMode) => void }) {
  return (
    <div role="radiogroup" aria-label="目標模式" className="grid grid-cols-2 gap-3">
      {GOAL_MODES.map(({ mode, Icon, tone, label, hint }) => {
        const on = value === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(mode)}
            className={cn(
              "relative flex flex-col items-center rounded-3xl bg-white px-2 py-4 text-center shadow-[var(--shadow-card)] transition-transform active:scale-[0.97]",
              on && "ring-2 ring-sea-500",
            )}
          >
            <IconTile icon={Icon} tone={tone} size="lg" solid={on} />
            <span className="mt-2 block text-[14px] font-semibold text-ink-900">{label}</span>
            <span className="block text-[12px] text-ink-500">{hint}</span>
            {on && (
              <span className="absolute top-2.5 right-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-sea-500 text-white" aria-hidden>
                <Check size={14} strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
