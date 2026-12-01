import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { Room } from "@/lib/types";

/** 首頁的共同使命簡介：初衷一眼看得到，點了看全文（C-1、PRD §12.1） */
export function MissionSummary({ room }: { room: Room }) {
  return (
    <Link
      href={`/r/${room.id}/mission`}
      className="block rounded-[var(--radius-card)] bg-sea-50 p-4 transition-colors hover:bg-sea-100 focus-visible:outline-2 focus-visible:outline-sea-500"
    >
      <div className="flex items-center justify-between text-[13px] font-medium text-sea-700">
        <span>我們為什麼出發</span>
        <span className="inline-flex items-center gap-0.5 text-sea-600">
          看完整約定
          <ChevronRight size={18} />
        </span>
      </div>
      <p className="mt-2 text-[15px] font-medium leading-relaxed text-ink-900">{room.mission}</p>
      <p className="mt-1 line-clamp-2 text-[15px] leading-relaxed text-ink-700">{room.motivation}</p>
    </Link>
  );
}
