import { cn } from "@/lib/cn";
import type { AvatarTone, MemberDayStatus } from "@/lib/types";

const tones: Record<AvatarTone, string> = {
  sea: "bg-sea-100 text-sea-700",
  leaf: "bg-leaf-100 text-leaf-600",
  sun: "bg-sun-100 text-[#9a7420]",
  coral: "bg-coral-100 text-[#a85c48]",
  sand: "bg-sand-200 text-ink-700",
};

const dots: Record<MemberDayStatus, string> = {
  active: "bg-sea-500",
  done: "bg-leaf-500",
  in_progress: "bg-sun-400",
  not_started: "bg-ink-300",
  resting: "bg-sand-300",
};

/** 名字第一個字的圓形頭像；給 status 會在右下角加狀態點 */
export function Avatar({
  name,
  tone,
  size = "md",
  status,
  className,
}: {
  name: string;
  tone: AvatarTone;
  size?: "sm" | "md" | "lg";
  status?: MemberDayStatus;
  className?: string;
}) {
  const s = { sm: "h-7 w-7 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg" }[size];
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span className={cn("inline-flex items-center justify-center rounded-full font-medium", s, tones[tone])} aria-hidden>
        {name.slice(0, 1)}
      </span>
      {status && (
        <span
          className={cn(
            "absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full ring-2 ring-sand-50",
            dots[status],
            status === "active" && "animate-pulse",
          )}
          aria-hidden
        />
      )}
    </span>
  );
}

export const STATUS_LABEL: Record<MemberDayStatus, string> = {
  active: "進行中",
  done: "今日已完成",
  in_progress: "今天做了一些",
  not_started: "今天尚未開始",
  resting: "休息中",
};
