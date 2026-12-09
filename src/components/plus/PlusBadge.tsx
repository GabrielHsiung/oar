import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

/** 小小的「Plus」標籤：深色底＋陽光黃字（名字旁、鎖住的選項、「我」頁入口） */
export function PlusBadge({ className, size = "sm" }: { className?: string; size?: "xs" | "sm" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full bg-ink-900 font-extrabold tracking-wide text-sun-400 select-none",
        size === "xs" ? "h-4 px-1.5 text-[9px]" : "h-5 px-2 text-[11px]",
        className,
      )}
    >
      <Sparkles size={size === "xs" ? 8 : 10} strokeWidth={2.6} aria-hidden />
      Plus
    </span>
  );
}
