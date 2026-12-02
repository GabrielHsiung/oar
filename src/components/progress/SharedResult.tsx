import { Sailboat, Trophy } from "lucide-react";
import Link from "next/link";
import { Voyage } from "@/components/boat/Voyage";
import { Card, IconTile, Pill, ProgressRing } from "@/components/ui/App";
import { formatAmount, formatPercent } from "@/lib/format";
import type { RoomProgress } from "@/lib/selectors";
import { CardHeader } from "./CardHeader";

/** 共同成果卡：小船＋共同百分比＋我的貢獻占比圓環＋看回顧（不和別人比較） */
export function SharedResult({ roomId, progress, contribution }: { roomId: string; progress: RoomProgress; contribution: number }) {
  const share = progress.completed > 0 ? contribution / progress.completed : 0;
  return (
    <Card>
      <CardHeader
        icon={Sailboat}
        title="共同成果"
        trailing={
          <Pill tone="leaf" className="tabular text-[13px] font-bold">
            {formatPercent(progress.ratio)}
          </Pill>
        }
      />
      <div className="mt-3 overflow-hidden rounded-2xl bg-sea-50">
        <Voyage
          position={progress.boatPosition}
          arrived={progress.finished}
          label={`共同進度 ${formatAmount(progress.completed, progress.unit)} / ${formatAmount(progress.target, progress.unit)}`}
        />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <ProgressRing ratio={share} size={60} stroke={7} tone="sea" label={`我的占比 ${formatPercent(share)}`}>
          <span className="tabular text-[13px] font-bold text-ink-900">{formatPercent(share)}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium text-ink-500">我的貢獻</p>
          <p className="tabular truncate text-[17px] font-bold text-ink-900">{formatAmount(contribution, progress.unit)}</p>
        </div>
        <Link
          href={`/r/${roomId}/summary`}
          aria-label="看完整回顧"
          className="flex shrink-0 flex-col items-center gap-1 rounded-2xl px-2 py-1 transition-transform active:scale-95"
        >
          <IconTile icon={Trophy} tone="sun" />
          <span className="text-[12px] font-semibold text-ink-700">回顧</span>
        </Link>
      </div>
    </Card>
  );
}
