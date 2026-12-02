import { ChevronRight, Quote } from "lucide-react";
import Link from "next/link";
import { IconTile } from "@/components/ui/App";
import type { Room } from "@/lib/types";

/** 首頁的初衷卡：一句共同目標，點整張卡看完整約定（C-1、PRD §12.1） */
export function MissionSummary({ room }: { room: Room }) {
  return (
    <Link
      href={`/r/${room.id}/mission`}
      aria-label={`共同使命：${room.mission}`}
      className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-[var(--shadow-card)] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-sea-500"
    >
      <IconTile icon={Quote} tone="sea" />
      <p className="line-clamp-2 min-w-0 flex-1 text-[15px] font-semibold leading-snug text-ink-900">{room.mission}</p>
      <ChevronRight size={18} className="shrink-0 text-ink-300" aria-hidden />
    </Link>
  );
}
