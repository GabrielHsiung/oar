"use client";

import { cn } from "@/lib/cn";
import { haptics } from "@/lib/haptics";

/** 分段切換（2–4 個選項） */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex rounded-xl bg-sand-100 p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              if (!active) haptics.selection();
              onChange(o.value);
            }}
            className={cn(
              "press flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm",
              active ? "bg-white font-medium text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-700",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
