"use client";

import { Lock } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { PlusBadge } from "./PlusBadge";
import { PlusSheet } from "./PlusSheet";

/**
 * 人數上限步進器的「＋」到免費版上限時換成這顆：小鎖＋Plus，點了說明一句。
 */
export function MemberLimitLock({ max, className }: { max: number; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`超過 ${max} 人需要拍拍 Plus`}
        onClick={() => setOpen(true)}
        className={cn("press relative inline-flex h-12 w-12 items-center justify-center rounded-full bg-sand-100 text-ink-500", className)}
      >
        <Lock size={18} strokeWidth={2.4} aria-hidden />
        <PlusBadge size="xs" className="absolute -right-1.5 -bottom-1 ring-2 ring-white" />
      </button>
      <PlusSheet open={open} onClose={() => setOpen(false)} title="更大的房間">
        免費版房間最多 {max} 人；升級 Plus，房間可以到 50 人。
      </PlusSheet>
    </>
  );
}
