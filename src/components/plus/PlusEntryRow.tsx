"use client";

import { ChevronRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { PlusBadge } from "./PlusBadge";
import { usePlan } from "./usePlan";

/** 「我」頁的一列入口：拍拍 Plus（免費版看介紹、Plus 看到期日） */
export function PlusEntryRow() {
  const { isPlus, until } = usePlan();
  return (
    <Link
      href="/plus"
      className="press-row anim-in flex items-center gap-3 rounded-3xl bg-white p-4 shadow-[var(--shadow-card)]"
    >
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink-900 text-sun-400" aria-hidden>
        <Sparkles size={21} strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[15px] font-bold text-ink-900">
          拍拍 Plus
          <PlusBadge size="xs" />
        </span>
        <span className="block truncate text-[13px] text-ink-500">
          {isPlus ? (until ? `Plus 到 ${until}` : "你是 Plus 會員") : "更多旅程、更大的房間、特別主題"}
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />
    </Link>
  );
}
