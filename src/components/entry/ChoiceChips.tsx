"use client";

import { cn } from "@/lib/cn";

/** 可換行的單選小膠囊（選項超過 4 個、Segmented 放不下時用） */
export function ChoiceChips<T extends string>({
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
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-9 rounded-full px-3.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-sea-500",
              active ? "bg-sea-500 font-medium text-white" : "bg-white text-ink-700 ring-1 ring-line hover:bg-sand-100",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
