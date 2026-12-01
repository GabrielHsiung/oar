import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Voyage } from "@/components/boat/Voyage";
import { formatAmount, formatPercent } from "@/lib/format";
import type { RoomProgress } from "@/lib/selectors";

/** 共同成果：小船＋共同百分比＋我的貢獻占比 */
export function SharedResult({ roomId, progress, contribution }: { roomId: string; progress: RoomProgress; contribution: number }) {
  const share = progress.completed > 0 ? contribution / progress.completed : 0;
  return (
    <div>
      <Voyage position={progress.boatPosition} arrived={progress.finished} />
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="text-[13px] text-ink-500">
          共同進度 {formatAmount(progress.completed, progress.unit)} / {formatAmount(progress.target, progress.unit)}
        </div>
        <div className="tabular text-xl font-semibold text-leaf-600">{formatPercent(progress.ratio)}</div>
      </div>
      <p className="mt-3 text-[15px] text-ink-700">
        你貢獻了 {formatAmount(contribution, progress.unit)}（占全體 {formatPercent(share)}）
      </p>
      <Link
        href={`/r/${roomId}/summary`}
        className="mt-2 inline-flex items-center gap-0.5 text-[15px] font-medium text-sea-600 hover:underline"
      >
        看完整回顧
        <ChevronRight size={18} />
      </Link>
    </div>
  );
}
