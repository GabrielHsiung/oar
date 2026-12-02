"use client";

import type { LucideIcon } from "lucide-react";
import { IconTile, type Tone } from "@/components/ui/App";
import { cn } from "@/lib/cn";

/** 開關（純視覺）；放在可點的整列裡 */
export function Switch({ on, className }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("relative inline-flex h-8 w-[52px] shrink-0 rounded-full transition-colors", on ? "bg-leaf-500" : "bg-sand-300", className)}
    >
      <span
        className={cn(
          "absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200",
          on && "translate-x-5",
        )}
      />
    </span>
  );
}

/** 整列可點的開關：左圖示、標題、右開關（≥56px 高） */
export function ToggleRow({
  icon,
  tone = "sea",
  title,
  subtitle,
  on,
  onChange,
  disabled,
}: {
  icon: LucideIcon;
  tone?: Tone;
  title: string;
  subtitle?: string;
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex min-h-14 w-full items-center gap-3 py-2.5 text-left active:opacity-70 disabled:opacity-50"
    >
      <IconTile icon={icon} tone={tone} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-ink-900">{title}</span>
        {subtitle && <span className="block truncate text-[13px] text-ink-500">{subtitle}</span>}
      </span>
      <Switch on={on} />
    </button>
  );
}
