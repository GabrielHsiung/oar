"use client";

import { Images, User, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import type { JournalView } from "./timeline";

export type JournalTab = JournalView;

const OPTIONS: { value: JournalTab; icon: LucideIcon; label: string }[] = [
  { value: "room", icon: Users, label: "大家" },
  { value: "mine", icon: User, label: "我的" },
  { value: "photos", icon: Images, label: "照片" },
];

/** 圖示分段切換：大家／我的／照片（大顆、48px 高） */
export function JournalTabs({ value, onChange }: { value: JournalTab; onChange: (v: JournalTab) => void }) {
  return (
    <div role="radiogroup" aria-label="日誌分類" className="flex rounded-2xl bg-sand-200 p-1">
      {OPTIONS.map(({ value: v, icon: Icon, label }) => {
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(v)}
            className={cn(
              "flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-[14px] font-semibold transition-[color,background-color,transform] active:scale-[0.98]",
              active ? "bg-white text-sea-600 shadow-[var(--shadow-card)]" : "text-ink-500",
            )}
          >
            <Icon size={19} strokeWidth={2.2} aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
