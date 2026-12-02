import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Card, IconTile } from "@/components/ui/App";
import { formatAmount } from "@/lib/format";
import type { WeekCompare } from "./compute";

/** 趨勢卡：圖示＋一句話（最近 7 天 vs 前 7 天平均），不加激勵語 */
export function TrendLine({ data, unit }: { data: WeekCompare | null; unit: string }) {
  if (!data) {
    return (
      <Card className="flex items-center gap-3">
        <IconTile icon={Minus} tone="sand" />
        <p className="min-w-0 flex-1 text-[14px] text-ink-500">累積幾天後會出現每週比較</p>
      </Card>
    );
  }

  let dir: "up" | "down" | "flat" = "flat";
  let tail = "";
  if (data.prevAvg !== null) {
    const diff = data.recentAvg - data.prevAvg;
    const step = unit === "分鐘" ? 1 : 0.1;
    if (Math.abs(diff) < step) tail = "，和前 7 天差不多";
    else {
      dir = diff > 0 ? "up" : "down";
      tail = `，比前 7 天${diff > 0 ? "多" : "少"} ${formatAmount(Math.abs(diff), unit)}`;
    }
  }
  const icon = dir === "up" ? TrendingUp : dir === "down" ? TrendingDown : Minus;
  const tone = dir === "up" ? "leaf" : dir === "down" ? "sea" : "sand";

  return (
    <Card className="flex items-center gap-3">
      <IconTile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-snug font-semibold text-ink-900">
          近 7 天平均 {formatAmount(data.recentAvg, unit)}
          {tail}
        </p>
        <p className="truncate text-[12px] text-ink-500">不含今天{data.prevAvg === null ? "・未滿兩週" : ""}</p>
      </div>
    </Card>
  );
}
